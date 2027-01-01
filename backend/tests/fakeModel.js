// Sandbox-only test double: this environment has no network path to
// MongoDB's binary CDN (mongodb-memory-server needs to download a real
// mongod) and no mongod package in the apt repos, so a true integration
// test against real MongoDB isn't possible here. This fake implements
// just enough of the Mongoose query surface that authService/userService/
// patientService actually call, so the REAL business logic under test
// still runs end-to-end — only the storage layer underneath is faked.
// This is a stand-in for this sandbox only; run the real Jest suite
// against mongodb-memory-server (or a docker-compose Mongo) in an
// environment with normal internet access for full confidence.

import { EventEmitter } from 'events';
import mongoose from 'mongoose';

let idCounter = 1;
// A real mongoose.Types.ObjectId, not a hand-rolled lookalike — this
// matters whenever a fake doc's own _id ends up stored as ANOTHER fake
// doc's reference field (e.g. appointmentService.create() does
// `Appointment.create({ patientId: patient._id, ... })`) and later
// passes through a real `mongoose.isValidObjectId()` check elsewhere in
// the service layer (patientService.getForAccess() does exactly this).
// A plain `{toString, toHexString, equals}` object fails that check —
// mongoose.isValidObjectId() only accepts a real ObjectId instance, a
// 12-byte buffer, or a valid 24-char hex string — so chained
// cross-service calls were silently 404ing against the fake store even
// though the real app logic was correct. A real ObjectId instance
// satisfies isValidObjectId() exactly like production does.
function genId() {
  const hex = (idCounter++).toString(16).padStart(24, '0');
  return new mongoose.Types.ObjectId(hex);
}

function isIdLike(value) {
  return value != null && typeof value === 'object' && typeof value.toHexString === 'function';
}

function matchesValue(docValue, condition) {
  if (condition && typeof condition === 'object' && !Array.isArray(condition) && !isIdLike(condition)) {
    return Object.entries(condition).every(([op, opValue]) => {
      switch (op) {
        case '$gt': return docValue > opValue;
        case '$gte': return docValue >= opValue;
        case '$lt': return docValue < opValue;
        case '$lte': return docValue <= opValue;
        case '$ne': return String(docValue) !== String(opValue?.toString ? opValue.toString() : opValue);
        case '$nin': return !opValue.map(v => String(v)).includes(String(docValue));
        case '$in': return opValue.map(v => String(v)).includes(String(docValue));
        case '$search': return true; // fake text search: accept-all
        default: return docValue === opValue;
      }
    });
  }
  if (condition === null) return docValue === null || docValue === undefined;
  if (docValue && docValue.toString && condition && condition.toString) {
    return docValue.toString() === condition.toString();
  }
  return docValue === condition;
}

function matches(doc, query) {
  return Object.entries(query).every(([key, value]) => matchesValue(doc[key], value));
}

// `sensitiveFields` replicates the handful of real Mongoose schemas that
// strip a field in their own toJSON transform (User.hashedPassword,
// MedicalDocument.storageKey — see src/models/*.js). Without this, the
// fake model's generic toJSON would silently serialize those fields in
// every test response, masking the exact class of bug a real security
// regression test is meant to catch (and this was caught the hard way:
// see tests/securityRegression.test.js's password-handling tests, which
// failed against the unpatched fake before this was added). This is
// still not full MongoDB-schema-transform equivalence — it only covers
// the fields explicitly declared here — so real verification against an
// actual MongoDB connection (see the project README) still stands.
export function makeFakeModel(defaults = {}, { sensitiveFields = [] } = {}) {
  let store = [];

  class FakeDoc {
    constructor(data) {
      Object.assign(this, { _id: genId(), createdAt: new Date(), updatedAt: new Date() }, defaults, data);
    }
    async save() {
      this.updatedAt = new Date();
      const idx = store.findIndex(d => d._id.toString() === this._id.toString());
      if (idx >= 0) store[idx] = this;
      else store.push(this);
      return this;
    }
    toJSON() {
      const { _id, ...rest } = this;
      for (const field of sensitiveFields) delete rest[field];
      return { id: _id.toString(), ...rest };
    }
  }

  function chain(results) {
    const api = {
      _results: results,
      sort() { return api; },
      skip(n) { api._results = api._results.slice(n); return api; },
      limit(n) { api._results = api._results.slice(0, n); return api; },
      select() { return api; },
      then(resolve, reject) { return Promise.resolve(api._results).then(resolve, reject); },
    };
    return api;
  }

  return {
    async create(data) {
      const doc = new FakeDoc(data);
      store.push(doc);
      return doc;
    },
    find(query = {}) {
      return chain(store.filter(d => matches(d, query)));
    },
    findOne(query = {}) {
      const found = store.find(d => matches(d, query)) || null;
      const api = {
        sort() { return api; },
        then(resolve, reject) { return Promise.resolve(found).then(resolve, reject); },
      };
      return api;
    },
    async findById(id) {
      if (!id) return null;
      return store.find(d => d._id.toString() === id.toString()) || null;
    },
    async countDocuments(query = {}) {
      return store.filter(d => matches(d, query)).length;
    },
    async updateMany(query, update) {
      store.filter(d => matches(d, query)).forEach(d => Object.assign(d, update));
    },
    async updateOne(query, update) {
      const doc = store.find(d => matches(d, query));
      if (doc) Object.assign(doc, update);
    },
    // Real Mongoose's findOneAndUpdate: finds the first doc matching
    // `query`, applies `update` (a `$set` wrapper or a plain field map —
    // either is accepted here, same as real Mongoose), and returns the
    // updated doc with `{ new: true }` (the default this fake assumes,
    // since every real call site in this codebase passes it) or null if
    // nothing matched. Matters beyond convenience: appointmentService's
    // status-transition race guard relies on the query's `status: <old
    // value>` condition actually being re-checked at write time — a
    // naive find-then-save fake would silently let two conflicting
    // "concurrent" test requests both succeed.
    async findOneAndUpdate(query = {}, update = {}, _options = {}) {
      const doc = store.find(d => matches(d, query));
      if (!doc) return null;
      const fields = update && update.$set ? update.$set : update;
      Object.assign(doc, fields, { updatedAt: new Date() });
      return doc;
    },
    async findOneAndDelete(query = {}) {
      const idx = store.findIndex(d => matches(d, query));
      if (idx === -1) return null;
      const [doc] = store.splice(idx, 1);
      return doc;
    },
    __reset() { store = []; },
    __all() { return store; },
  };
}
