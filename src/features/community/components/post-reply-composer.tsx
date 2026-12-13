"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { addQuestionCommentAction } from "@/features/question-comment/actions";
import { ComposeBox } from "@/features/question-comment/components/compose-box";
import {
  AddQuestionCommentSchema,
  COMMENT_TEXT_MAX_LENGTH,
  type AddQuestionCommentInput,
} from "@/features/question-comment/schemas";
import { POST_REPLY_INPUT_ID } from "./post-card";

/**
 * Kotak balasan di bawah postingan, seperti membalas tweet. Balasan disimpan
 * sebagai komentar publik pada target `post`, sama dengan diskusi modul lain.
 */
export function PostReplyComposer({
  postId,
  author,
  replyingTo,
}: {
  postId: number;
  author: { displayName: string; avatarUrl: string | null } | null;
  /** Username penulis postingan, untuk keterangan "Membalas @...". */
  replyingTo: string | null;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const empty: AddQuestionCommentInput = {
    target: { type: "post", postId },
    commentText: "",
    commentImages: [],
    visibility: "PUBLIC",
  };
  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm<AddQuestionCommentInput>({
    resolver: zodResolver(AddQuestionCommentSchema),
    defaultValues: empty,
  });
  const text = useWatch({ control, name: "commentText" });
  const images = useWatch({ control, name: "commentImages" });

  // Tombol komentar di feed menautkan ke `/post/:id#balas`: langsung siap mengetik.
  useEffect(() => {
    if (window.location.hash === "#balas") document.getElementById(POST_REPLY_INPUT_ID)?.focus();
  }, []);

  function onSubmit(values: AddQuestionCommentInput) {
    startTransition(async () => {
      const result = await addQuestionCommentAction({ ...values, visibility: "PUBLIC" });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      reset(empty);
      toast.success("Balasan terkirim.");
      router.refresh();
    });
  }

  return (
    <form id="balas" onSubmit={handleSubmit(onSubmit)} noValidate className="scroll-mt-24">
      <ComposeBox
        author={author}
        textarea={register("commentText")}
        inputId={POST_REPLY_INPUT_ID}
        text={text}
        maxLength={COMMENT_TEXT_MAX_LENGTH}
        placeholder="Tulis balasanmu..."
        label="Balasan untuk postingan ini"
        context={
          replyingTo ? (
            <>
              Membalas <span className="font-mono font-black text-neo-blue">@{replyingTo}</span>
            </>
          ) : undefined
        }
        images={images}
        onImagesChange={(urls) => setValue("commentImages", urls, { shouldDirty: true })}
        submitLabel="Balas"
        isPending={isPending}
        error={errors.commentText?.message ?? errors.commentImages?.message}
      />
    </form>
  );
}
