import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import {
  RevokeAllConnectionsButton,
  RevokeConnectionButton,
} from "@/features/article-mcp/components/connection-actions";
import { CopyText } from "@/features/article-mcp/components/copy-text";
import { MCP_RESOURCE_URL } from "@/features/article-mcp/oauth";
import { requireAdmin } from "@/lib/auth";
import { listMcpConnections } from "@/lib/mcp-connection";

export const metadata: Metadata = { title: "Hubungkan Agen - Admin" };

const timeZone = "Asia/Jakarta";
const date = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone });
const dateTime = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone,
});

export default async function AdminArticleMcpPage() {
  const { user } = await requireAdmin();
  const connections = await listMcpConnections(user.id);

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <div>
        <Link
          href="/admin/article"
          className="inline-flex min-h-11 items-center gap-1.5 font-mono text-xs font-bold text-foreground/70 hover:underline"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Kembali ke daftar
        </Link>
        <h1 className="text-2xl font-black uppercase sm:text-3xl">Hubungkan Agen</h1>
        <p className="mt-1 max-w-2xl text-sm font-semibold text-foreground/75">
          Agen AI yang terhubung bisa menulis, mengubah, menerbitkan, dan mengarsipkan artikel atas
          nama akunmu. Agen tidak bisa membuka soal atau data pengguna.
        </p>
      </div>

      <section className="neo-surface p-5 sm:p-6" aria-labelledby="mcp-address">
        <h2 id="mcp-address" className="text-lg font-black">
          Alamat MCP
        </h2>
        <div className="mt-3">
          <CopyText value={MCP_RESOURCE_URL} label="alamat MCP" />
        </div>

        <h3 className="mt-6 font-extrabold">Claude di web, desktop, atau ponsel</h3>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm font-medium">
          <li>Di claude.ai, buka Settings, lalu Connectors.</li>
          <li>Pilih Add custom connector dan tempel alamat di atas.</li>
          <li>Tekan Connect, masuk dengan akun admin ini, lalu tekan Izinkan.</li>
        </ol>

        <h3 className="mt-6 font-extrabold">Claude Code</h3>
        <p className="mt-2 mb-3 text-sm font-medium">
          Jalankan perintah ini di terminal, lalu buka <code className="font-bold">/mcp</code> di
          Claude Code untuk masuk.
        </p>
        <CopyText
          value={`claude mcp add --transport http nihongofy ${MCP_RESOURCE_URL}`}
          label="perintah Claude Code"
        />
      </section>

      <section aria-labelledby="mcp-connections" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="mcp-connections" className="text-lg font-black">
            Agen terhubung
          </h2>
          {connections.length > 1 && <RevokeAllConnectionsButton />}
        </div>
        {connections.length === 0 ? (
          <p className="neo-surface p-5 text-sm font-semibold">
            Belum ada agen. Hubungkan yang pertama dengan alamat di atas.
          </p>
        ) : (
          <ul className="neo-surface divide-y-2 divide-neo-ink/20">
            {connections.map((connection) => (
              <li
                key={connection.id}
                className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="font-extrabold break-words">{connection.clientName}</p>
                  <p className="mt-1 text-sm font-medium text-foreground/75">
                    Akses dikirim ke {connection.destination}. Terakhir dipakai{" "}
                    {dateTime.format(new Date(connection.lastUsedAt))} WIB.
                  </p>
                  <p className="text-sm font-medium text-foreground/75">
                    Terhubung sejak {date.format(new Date(connection.createdAt))}, berakhir{" "}
                    {date.format(new Date(connection.expiresAt))} bila tidak dipakai.
                  </p>
                </div>
                <RevokeConnectionButton id={connection.id} name={connection.clientName} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
