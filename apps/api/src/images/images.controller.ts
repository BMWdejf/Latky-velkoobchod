import {
  BadGatewayException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Res,
  StreamableFile,
} from "@nestjs/common";
import type { Response } from "express";
import { IMAGE_FILE_PATTERN } from "./image-file-name";
import { ImageNamesService } from "./image-names.service";

const IMAGE_WIDTH = 600;
const FETCH_TIMEOUT_MS = 10_000;
export const IMAGE_CACHE_CONTROL = "public, max-age=86400";

@Controller("images")
export class ImagesController {
  constructor(private readonly names: ImageNamesService) {}

  /** The photo bytes. Only files used by a product have a name, so this is no open proxy. */
  @Get(":file")
  async image(
    @Param("file") file: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const id = IMAGE_FILE_PATTERN.test(file)
      ? await this.names.fileIdFor(file)
      : null;
    if (!id) {
      throw new NotFoundException();
    }

    const source = await fetch(
      `https://lh3.googleusercontent.com/d/${id}=w${IMAGE_WIDTH}`,
      { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) },
    ).catch(() => null);
    const type = source?.headers.get("content-type") ?? "";
    if (!source?.ok || !type.startsWith("image/")) {
      throw new BadGatewayException("Image is not available");
    }

    response.setHeader("Cache-Control", IMAGE_CACHE_CONTROL);
    return new StreamableFile(Buffer.from(await source.arrayBuffer()), {
      type,
      disposition: `inline; filename="${file}"`,
    });
  }
}
