import * as mongoose from 'mongoose';

import yahooAuth from './yahooAuth.ts';

export interface ILeague {
  key: string;
  lastNotifiedTransaction?: string;
  name: string;
}

export interface IUser {
  accessToken: string;
  email: string;
  expires: Date;
  id: string;
  leagues: ILeague[];
  refreshToken: string;
  renewToken: () => Promise<void>;
}

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true },
    accessToken: { type: String, required: true },
    refreshToken: { type: String, required: true },
    expires: { type: Date, required: true },
    leagues: [
      {
        _id: false,
        key: { type: String, required: true },
        name: { type: String, required: true },
        lastNotifiedTransaction: String,
      },
    ],
  },
  { timestamps: true },
);

// biome-ignore lint/complexity/useLiteralKeys: Mongoose methods use an index signature.
userSchema.methods['renewToken'] = async function renewToken() {
  const token = yahooAuth.createToken(
    // biome-ignore lint/complexity/useLiteralKeys: Mongoose document properties use an index signature.
    this['accessToken'],
    // biome-ignore lint/complexity/useLiteralKeys: Mongoose document properties use an index signature.
    this['refreshToken'],
    'bearer',
    {},
  );
  const newToken = await token.refresh();
  // biome-ignore lint/complexity/useLiteralKeys: Mongoose document properties use an index signature.
  this['accessToken'] = newToken.accessToken;
  // biome-ignore lint/suspicious/noExplicitAny: incorrect type
  // biome-ignore lint/complexity/useLiteralKeys: Mongoose document properties use an index signature.
  this['expires'] = (newToken as any).expires;
};

export default mongoose.model<IUser>('User', userSchema);
