"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { ComposeBox } from "@/features/question-comment/components/compose-box";
import { createPostAction, updatePostAction } from "../actions";
import { CreatePostSchema, POST_TEXT_MAX_LENGTH, type CreatePostInput } from "../schemas";

/**
 * Form postingan baru, atau menyunting postingan yang ada bila `postId` diisi.
 * Gambar memakai uploader komentar (prefix object dan kuotanya sama).
 */
export function PostComposer({
  postId,
  initial,
  author,
  isPrivateAccount,
  onDone,
  onCancel,
}: {
  postId?: number;
  initial?: CreatePostInput;
  /** Viewer yang menulis, untuk avatar di samping kotak tulis. */
  author?: { displayName: string; avatarUrl: string | null } | null;
  /** Akun penulis private: diberi tahu bahwa postingannya tidak masuk feed global. */
  isPrivateAccount?: boolean;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const isNew = postId === undefined;
  const empty: CreatePostInput = initial ?? { text: "", images: [] };
  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm<CreatePostInput>({
    resolver: zodResolver(CreatePostSchema),
    defaultValues: empty,
  });
  const text = useWatch({ control, name: "text" });
  const images = useWatch({ control, name: "images" });

  function onSubmit(values: CreatePostInput) {
    startTransition(async () => {
      const result = isNew ? await createPostAction(values) : await updatePostAction({ postId, ...values });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      if (isNew) reset({ text: "", images: [] });
      toast.success(isNew ? "Postingan terbit." : "Postingan disunting.");
      onDone?.();
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <ComposeBox
        author={author}
        textarea={register("text")}
        text={text}
        maxLength={POST_TEXT_MAX_LENGTH}
        placeholder={isNew ? "Lagi belajar apa hari ini?" : "Sunting postingan..."}
        label="Isi postingan"
        images={images}
        onImagesChange={(urls) => setValue("images", urls, { shouldDirty: true })}
        submitLabel={isNew ? "Posting" : "Simpan"}
        isPending={isPending}
        error={errors.text?.message ?? errors.images?.message}
        hint={
          isNew && isPrivateAccount
            ? "Akunmu private: hanya kamu dan follower yang disetujui yang melihatnya."
            : undefined
        }
        onCancel={onCancel}
        autoFocus={!isNew}
        size={isNew ? "large" : "default"}
      />
    </form>
  );
}
