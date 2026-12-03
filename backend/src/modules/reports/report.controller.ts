import type { Request, Response } from "express";
import { asyncHandler } from "../../shared/utils/asyncHandler";
import { ok } from "../../shared/utils/apiResponse";
import * as reportService from "./report.service";

export const summary = asyncHandler(async (req: Request, res: Response) => {
  const data = await reportService.getSummary({
    from: req.query.from as string | undefined,
    to: req.query.to as string | undefined,
  });
  ok(res, data);
});
