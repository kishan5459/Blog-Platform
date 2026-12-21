import { Schema, model, Types } from 'mongoose';

interface IToken {
  token: string;
  userId: Types.ObjectId;
  expiresAt: Date;
}

const tokenSchema = new Schema<IToken>({
  token: { type: String, required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, required: true, index: true },
  expiresAt: { type: Date, required: true },
});

// MongoDB removes expired refresh tokens by itself
tokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default model<IToken>('Token', tokenSchema);
