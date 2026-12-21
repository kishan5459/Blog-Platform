import { Schema, model, Types } from 'mongoose';

interface ILike {
  userId: Types.ObjectId;
  blogId?: Types.ObjectId;
  commentId?: Types.ObjectId;
}

const likeSchema = new Schema<ILike>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  blogId: { type: Schema.Types.ObjectId, ref: 'Blog' },
  commentId: { type: Schema.Types.ObjectId, ref: 'Comment' },
});

// One like per user, enforced by the database so double clicks cannot count twice
likeSchema.index(
  { userId: 1, blogId: 1 },
  { unique: true, partialFilterExpression: { blogId: { $exists: true } } },
);
likeSchema.index(
  { userId: 1, commentId: 1 },
  { unique: true, partialFilterExpression: { commentId: { $exists: true } } },
);

export default model<ILike>('Like', likeSchema);
