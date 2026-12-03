import { Schema, model } from "mongoose";

// Las imágenes se guardan en MongoDB porque en Vercel no hay disco persistente.
// El panel las reduce antes de subirlas, así que pesan unas decenas de KB.
const imageSchema = new Schema(
  {
    data: { type: Buffer, required: true },
    contentType: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const ImageModel = model("Image", imageSchema);
