import "server-only";
import type { PrismaClient } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { buildAnonymizedUsername } from "@/lib/username";
import { redactRaceGuesses } from "@/features/kana-word-race/server/lifecycle";

export const ANONYMIZED_DISPLAY_NAME = "Pengguna dihapus";

// Penghapusan akun menganonimkan baris User, tidak menghapusnya.
//
// Alasannya bukan kenyamanan: `QuestionComment.userId` dulu memakai
// `onDelete: Cascade`, sehingga satu penghapusan akun ikut memusnahkan setiap
// balasan pengguna lain pada thread milik akun itu. Baris User yang bertahan
// membuat thread tetap utuh, sementara identitas dan data pribadinya hilang.
//
// Yang dulu ikut terhapus oleh cascade sekarang WAJIB dihapus eksplisit di sini.
// Melewatkan satu relasi berarti data pribadi tertinggal di akun yang mengira
// dirinya sudah dihapus.
export async function anonymizeAccount(userId: number, database: PrismaClient = prisma) {
  const anonymizedAt = new Date();

  await database.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
    const current = await tx.user.findUniqueOrThrow({
      where: { id: userId },
      select: { username: true },
    });

    // Handle lama ikut masuk ke username anonim, dan dipotong agar muat dalam
    // batas 30 karakter. Dua handle dengan awalan sama yang dianonimkan pada
    // detik yang sama akan menghasilkan string identik, jadi bentrokannya
    // diselesaikan dengan salt acak — bukan dibiarkan menggagalkan cron.
    let anonymizedUsername = buildAnonymizedUsername(current.username, anonymizedAt);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const clash = await tx.user.findUnique({
        where: { username: anonymizedUsername },
        select: { id: true },
      });
      if (!clash || clash.id === userId) break;
      anonymizedUsername = buildAnonymizedUsername(
        current.username,
        anonymizedAt,
        Math.random().toString(36).slice(2, 6),
      );
    }

    // Comment tidak dihapus, hanya di-soft delete: root menjadi tombstone dan
    // balasan orang lain di bawahnya tetap terbaca. deletedById menunjuk diri
    // sendiri supaya moderasi tidak salah membacanya sebagai takedown admin.
    await tx.questionComment.updateMany({
      where: { userId, deletedAt: null },
      data: { deletedAt: anonymizedAt, deletedById: userId },
    });

    // Suara "membantu" yang diberikan akun ini ikut dihapus; jumlah suara pada
    // entri orang lain turun sesuai. Suara orang lain pada catatan akun ini
    // milik mereka dan tidak disentuh.
    await tx.questionCommentVote.deleteMany({ where: { userId } });

    // Relasi follow di kedua arah: siapa yang diikuti akun ini dan siapa yang
    // mengikutinya, termasuk permintaan yang masih menunggu. Grafik sosial
    // adalah data pribadi dan tidak punya nilai bagi thread siapa pun.
    await tx.follow.deleteMany({ where: { followerId: userId } });
    await tx.follow.deleteMany({ where: { followingId: userId } });

    // Postingan diperlakukan seperti comment: di-soft delete, bukan dihapus,
    // karena komentar orang lain menempel padanya. Yang punya komentar menjadi
    // tombstone tanpa isi dan tanpa identitas; deletedById = diri sendiri supaya
    // moderasi tidak membacanya sebagai takedown admin. Like yang diberikan akun
    // ini dihapus; like orang lain pada postingannya tidak disentuh.
    await tx.post.updateMany({
      where: { userId, deletedAt: null },
      data: { deletedAt: anonymizedAt, deletedById: userId },
    });
    await tx.postLike.deleteMany({ where: { userId } });

    await tx.kotobaClashRoom.updateMany({
      where: { hostUserId: userId },
      data: { hostUserId: null },
    });
    await tx.kotobaClashRoomMember.updateMany({
      where: { userId },
      data: {
        userId: null,
        guestHash: null,
        guestExpiresAt: null,
        nickname: ANONYMIZED_DISPLAY_NAME,
        nicknameKey: null,
        readyRevision: null,
        kickedAt: null,
        anonymizedAt,
      },
    });

    const raceMembers = await tx.kanaRaceMember.findMany({
      where: { userId },
      select: { id: true, roomId: true },
    });
    const raceHosted = await tx.kanaRaceRoom.findMany({
      where: { hostId: userId },
      select: { id: true },
    });
    await redactRaceGuesses(
      tx,
      raceMembers.map((member) => member.id),
      [...raceMembers.map((member) => member.roomId), ...raceHosted.map((room) => room.id)],
    );
    await tx.kanaRaceRoom.updateMany({
      where: { hostId: userId },
      data: { hostId: null, closedAt: anonymizedAt },
    });
    await tx.kanaRaceMember.updateMany({
      where: { userId },
      data: {
        userId: null,
        guestHash: null,
        guestExpiresAt: null,
        nickname: ANONYMIZED_DISPLAY_NAME,
        nicknameKey: null,
        readyRevision: null,
        anonymizedAt,
      },
    });

    // Anak dihapus lebih dulu agar tidak bergantung pada urutan cascade.
    await tx.flashcardRevlog.deleteMany({ where: { userId } });
    await tx.flashcardCard.deleteMany({ where: { userId } });
    await tx.flashcardDeckSubscription.deleteMany({ where: { userId } });
    await tx.flashcardCollection.deleteMany({ where: { userId } });

    await tx.practiceSession.deleteMany({ where: { userId } });
    await tx.attempt.deleteMany({ where: { userId } });
    await tx.kanaProgress.deleteMany({ where: { userId } });
    await tx.gentsukiSoalProgress.deleteMany({ where: { userId } });
    await tx.gentsukiMockAttempt.deleteMany({ where: { userId } });
    await tx.jlptMeterAttempt.deleteMany({ where: { userId } });
    const articleLikes = await tx.articleInteraction.findMany({
      where: { userId, favorited: true },
      orderBy: { articleId: "asc" },
      select: { articleId: true },
    });
    for (const like of articleLikes)
      await tx.article.updateMany({
        where: { id: like.articleId, favoriteCount: { gt: 0 } },
        data: { favoriteCount: { decrement: 1 } },
      });
    await tx.articleInteraction.deleteMany({ where: { userId } });

    await tx.conversationSession.deleteMany({ where: { userId } });
    await tx.conversationQuota.deleteMany({ where: { userId } });

    // Tanpa ini, login Google akan menghidupkan kembali akun yang sudah dihapus
    // lewat provider subject yang masih tertaut.
    await tx.oAuthAccount.deleteMany({ where: { userId } });
    await tx.authToken.deleteMany({ where: { userId } });

    // Laporan sengaja TIDAK dihapus: bug atau typo yang dilaporkan tetap perlu
    // ditindak setelah pelapornya pergi, dan menghapusnya berarti kehilangan
    // pekerjaan yang belum selesai. Yang dibuang adalah identitasnya — tautan
    // pelapor dan alamat balasan, yang merupakan satu-satunya data pribadi di
    // baris ini. `message` ditulis sendiri oleh pelapor tentang konten, bukan
    // tentang dirinya.
    await tx.report.updateMany({
      where: { reporterId: userId },
      data: { reporterId: null, replyEmail: null },
    });

    // Jejak audit admin sengaja DIPERTAHANKAN: itu catatan akuntabilitas atas
    // aksi terhadap konten orang lain, bukan data pribadi si aktor. Yang
    // dibersihkan hanya snapshot namanya; tautan actorId tetap ada dan kini
    // menunjuk baris yang sudah anonim.
    await tx.adminAuditLog.updateMany({
      where: { actorId: userId },
      data: { actorName: ANONYMIZED_DISPLAY_NAME },
    });

    // Suspend posting yang PERNAH DIBERIKAN akun ini (bila ia admin) dibiarkan:
    // `postingSuspendedById` pada akun orang lain adalah jejak moderasi, setara
    // AdminAuditLog. Suspend MILIK akun ini dikosongkan di update User di bawah —
    // alasannya ditulis admin tentang dirinya, jadi termasuk data pribadi.

    await tx.user.update({
      where: { id: userId },
      data: {
        username: anonymizedUsername,
        displayName: ANONYMIZED_DISPLAY_NAME,
        // Email dikosongkan supaya orangnya dapat mendaftar lagi dengan alamat
        // yang sama, dan supaya tidak ada jalur login yang tersisa. Username
        // lama justru dipertahankan di dalam handle anonim — keputusan produk,
        // lihat `buildAnonymizedUsername`.
        email: null,
        emailVerifiedAt: null,
        password: null,
        avatarUrl: null,
        avatarPublicId: null,
        avatarFormat: null,
        avatarBytes: null,
        allowAudioStorage: false,
        allowConversationStorage: false,
        // Isi profil publik ditulis pemiliknya tentang dirinya. Akun anonim tidak
        // punya halaman profil (`isProfileUnavailable`), tetapi kolomnya tetap
        // dikosongkan supaya tidak ada data pribadi yang tertinggal di baris ini.
        bio: null,
        jlptTarget: null,
        profileVisibility: "PUBLIC",
        postingSuspendedAt: null,
        postingSuspendedReason: null,
        postingSuspendedById: null,
        anonymizedAt,
        // Dikosongkan agar cron tidak memproses ulang baris yang sama.
        deletionScheduledFor: null,
      },
    });
  });
}
