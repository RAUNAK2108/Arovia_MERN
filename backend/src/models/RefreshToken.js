import mongoose from 'mongoose';

const { Schema } = mongoose;

// Design note: kept as its own collection rather than an embedded array
// on User. A user accumulates one of these per login/refresh over time —
// embedding would make the User document grow unboundedly and every
// login/refresh would rewrite the whole user record just to add one
// token. A separate collection also lets us index+expire old tokens
// (TTL index below) without touching User at all.
const refreshTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    jti: { type: String, required: true, unique: true },
    // Never store the raw refresh token — only a hash of it, so a DB
    // read/leak alone can't be replayed as a valid refresh token.
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    replacedByJti: { type: String, default: null },
  },
  { timestamps: true }
);

// TTL index: Mongo automatically removes documents once expiresAt has
// passed, so expired refresh tokens don't accumulate forever.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken = mongoose.model('RefreshToken', refreshTokenSchema);
