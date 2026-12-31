import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), createUpload: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/r2", () => ({ createArticleImageUpload: mocks.createUpload }));

import { ARTICLE_IMAGE_MAX_FILE_SIZE_BYTES } from "@/constants/storage";
import { createArticleImageUploadAction } from "./media-actions";

const image = { contentType: "image/png", byteLength: 100 };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdmin.mockResolvedValue({ userId: 1 });
  mocks.createUpload.mockResolvedValue({
    uploadUrl: "https://upload.example.test/signed",
    key: "jlpt-exam/articles/abc.png",
    url: "https://cdn.example.test/jlpt-exam/articles/abc.png",
    contentType: "image/png",
  });
});

describe("createArticleImageUploadAction", () => {
  it("menolak selain admin sebelum membuat alamat unggah", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("NEXT_NOT_FOUND"));

    await expect(createArticleImageUploadAction(image)).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.createUpload).not.toHaveBeenCalled();
  });

  it("mengembalikan alamat unggah dan alamat publik tanpa object key", async () => {
    await expect(createArticleImageUploadAction(image)).resolves.toEqual({
      ok: true,
      uploadUrl: "https://upload.example.test/signed",
      url: "https://cdn.example.test/jlpt-exam/articles/abc.png",
      contentType: "image/png",
    });
    expect(mocks.createUpload).toHaveBeenCalledWith(image);
  });

  it.each([
    ["tipe yang tidak didukung", { ...image, contentType: "image/svg+xml" }, "JPG, PNG, atau WebP"],
    ["file kosong", { ...image, byteLength: 0 }, "kosong"],
    [
      "file terlalu besar",
      { ...image, byteLength: ARTICLE_IMAGE_MAX_FILE_SIZE_BYTES + 1 },
      "maksimal 5 MB",
    ],
  ])("menolak %s", async (_name, input, message) => {
    await expect(createArticleImageUploadAction(input)).resolves.toEqual({
      ok: false,
      message: expect.stringContaining(message),
    });
    expect(mocks.createUpload).not.toHaveBeenCalled();
  });
});
