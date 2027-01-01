import mongoose from 'mongoose';

const { Schema } = mongoose;

// Messages embedded — always read as a whole conversation, bounded in
// size for a chatbot thread, same embedding reasoning as Cart/Order items.
const chatMessageSchema = new Schema(
  {
    role: { type: String, enum: ['USER', 'ASSISTANT'], required: true },
    content: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const chatbotConversationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    messages: { type: [chatMessageSchema], default: [] },
  },
  { timestamps: true }
);

chatbotConversationSchema.set('toJSON', {
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

export const ChatbotConversation = mongoose.model('ChatbotConversation', chatbotConversationSchema);
