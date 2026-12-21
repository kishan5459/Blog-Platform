import { Schema, model } from 'mongoose';

interface ISubscriber {
  email: string;
}

const subscriberSchema = new Schema<ISubscriber>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
  },
  { timestamps: true },
);

export default model<ISubscriber>('Subscriber', subscriberSchema);
