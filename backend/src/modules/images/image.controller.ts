import type { Request, Response } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { ok } from "../../shared/utils/apiResponse";
import * as imageService from "./image.service";

export const create = asyncHandler(async (req: Request, res: Response) => {
  const image = await imageService.createImage(req.body);
  ok(res, image, "Imagen subida", 201);
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  const image = await imageService.getImage(req.params.id);
  res.setHeader("Content-Type", image.contentType);
  // Una imagen nunca cambia (al reemplazarla se crea otra), así que el navegador y la CDN pueden guardarla
  res.setHeader("Cache-Control", "public, max-age=31536000, s-maxage=31536000, immutable");
  // El frontend vive en otro origen; helmet por defecto impediría mostrarla
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  res.send(image.data);
});
