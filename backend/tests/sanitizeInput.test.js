import { sanitizeMongoOperators } from '../src/middleware/sanitizeInput.js';

function run(req) {
  let called = false;
  sanitizeMongoOperators(req, {}, () => { called = true; });
  expect(called).toBe(true);
  return req;
}

describe('[sandbox-verified] sanitizeMongoOperators — NoSQL operator-injection defense', () => {
  it('strips a top-level $ operator key from req.query', () => {
    const req = { query: { status: { $ne: 'ACTIVE' } }, body: {}, params: {} };
    run(req);
    expect(req.query.status).toEqual({});
  });

  it('strips $where, $regex, $gt from req.body at any depth', () => {
    const req = {
      body: { filter: { $where: 'this.password.length > 0' }, nested: { deep: { $regex: '.*' } } },
      query: {},
      params: {},
    };
    run(req);
    expect(req.body.filter).toEqual({});
    expect(req.body.nested.deep).toEqual({});
  });

  it('strips a dotted-path key (embedded-document injection)', () => {
    const req = { body: { 'profile.isAdmin': true }, query: {}, params: {} };
    run(req);
    expect(req.body).toEqual({});
  });

  it('leaves ordinary values untouched', () => {
    const req = {
      body: { fullName: 'Raunak', age: 30, tags: ['a', 'b'], address: { city: 'Pune' } },
      query: { page: '2' },
      params: { id: 'abc123' },
    };
    run(req);
    expect(req.body).toEqual({ fullName: 'Raunak', age: 30, tags: ['a', 'b'], address: { city: 'Pune' } });
    expect(req.query).toEqual({ page: '2' });
    expect(req.params).toEqual({ id: 'abc123' });
  });

  it('sanitizes inside arrays of objects too', () => {
    const req = { body: { items: [{ $ne: 1 }, { ok: true }] }, query: {}, params: {} };
    run(req);
    expect(req.body.items).toEqual([{}, { ok: true }]);
  });
});
