import { ArrowDown, ArrowUp, Eye, EyeOff, ExternalLink, Trash2 } from "lucide-react";
import { PublicPage } from "@/components/public/PublicPage";
import { Button, Card, Chip, Empty, Field, LinkButton, PageHeader, Select, TextArea } from "@/components/ui";
import { addBlock, addLinkBlock, applyVibe, deleteBlock, moveBlock, setBlockSize, toggleBlock, updateDesign, updateProfile } from "@/app/dashboard/actions";
import { pageUrl } from "@/lib/brand";
import { FONTS } from "@/lib/font-stacks";
import { VIBES } from "@/lib/presets";
import { requirePage } from "@/lib/session";
import { BLOCK_KIND_LABEL, SIZE_LABEL, type BlockRow, type BlockSize, type Layout } from "@/lib/types";
import { cx } from "@/lib/utils";

export const metadata = { title: "Page" };

const LAYOUTS: { key: Layout; name: string; desc: string }[] = [
  { key: "list", name: "List", desc: "A clean stack of buttons" },
  { key: "bento", name: "Bento", desc: "Tiles in any size" },
  { key: "featured", name: "Featured", desc: "One highlight, then buttons" },
];

function Colour({ name, label, value }: { name: string; label: string; value: string }) {
  return (
    <label className="flex items-center gap-2.5 rounded-xl border border-line bg-surface p-2 pr-3">
      <input type="color" name={name} defaultValue={value} className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border-0 bg-transparent p-0" />
      <span className="text-xs font-semibold">{label}</span>
    </label>
  );
}

export default async function PageEditor({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase, page } = await requirePage();
  const { data } = await supabase.from("blocks").select("*, link:links(slug,destination,title)").eq("page_id", page.id).order("position");
  const blocks = (data ?? []) as unknown as BlockRow[];
  const t = page.theme;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Page"
        sub="Build your page, then pick how it looks. The preview updates when you save."
        actions={<LinkButton href={pageUrl(page.username)} kind="ghost"><ExternalLink size={16} /> View page</LinkButton>}
      />
      {error && <p role="alert" className="mb-5 rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{error}</p>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          <Card title="Profile" sub="Shown at the top of your page">
            <form action={updateProfile} className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-accent text-2xl font-bold text-white">
                  {page.avatar_url
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={page.avatar_url} alt="" className="h-full w-full object-cover" />
                    : (page.display_name || page.username).slice(0, 1).toUpperCase()}
                </div>
                <label className="block min-w-0 flex-1 text-[13px] font-semibold">Profile photo
                  <input type="file" name="avatar" accept="image/png,image/jpeg,image/webp" className="mt-1.5 block w-full text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-ink file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white" />
                </label>
              </div>
              <Field label="Display name" name="display_name" defaultValue={page.display_name} maxLength={60} />
              <TextArea label="Bio" name="bio" defaultValue={page.bio} maxLength={160} hint="Up to 160 characters" />
              <Button>Save profile</Button>
            </form>
          </Card>

          <Card title="Layout and look">
            <form action={updateDesign} className="space-y-5">
              <fieldset>
                <legend className="mb-2 text-[13px] font-semibold">Layout</legend>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {LAYOUTS.map((l) => (
                    <label key={l.key} className="cursor-pointer">
                      <input type="radio" name="layout" value={l.key} defaultChecked={page.layout === l.key} className="peer sr-only" />
                      <span className="block rounded-2xl border border-line bg-surface p-3.5 peer-checked:border-accent peer-checked:ring-2 peer-checked:ring-accent">
                        <span className="block text-sm font-semibold">{l.name}</span>
                        <span className="mt-0.5 block text-xs text-muted">{l.desc}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="mb-2 text-[13px] font-semibold">Colours</legend>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  <Colour name="bg" label="Background" value={t.bg} />
                  <Colour name="text" label="Text" value={t.text} />
                  <Colour name="accent" label="Accent" value={t.accent} />
                  <Colour name="button" label="Buttons" value={t.button} />
                  <Colour name="buttonText" label="Button text" value={t.buttonText} />
                </div>
              </fieldset>
              <div className="grid gap-3 sm:grid-cols-2">
                <Select label="Corners" name="radius" defaultValue={String(t.radius)}>
                  <option value="0">Square</option><option value="8">Slight</option><option value="18">Rounded</option><option value="28">Very round</option><option value="40">Pill</option>
                </Select>
                <Select label="Font" name="font" defaultValue={t.font}>
                  {Object.entries(FONTS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
                </Select>
              </div>
              <Button>Save look</Button>
            </form>
            <div className="mt-6 border-t border-line pt-5">
              <p className="mb-2.5 text-[13px] font-semibold">Or start from a vibe</p>
              <form action={applyVibe} className="flex flex-wrap gap-2">
                {VIBES.map((v) => (
                  <button key={v.key} name="vibe" value={v.key} className="flex items-center gap-2 rounded-full border border-line bg-surface py-1.5 pl-2 pr-3.5 text-xs font-semibold hover:bg-subtle">
                    <i className="h-5 w-5 rounded-full border border-black/10" style={{ background: v.theme.bg }} /> {v.name}
                  </button>
                ))}
              </form>
              <p className="mt-2 text-xs text-muted">A vibe replaces your colours and font. Layout and content stay.</p>
            </div>
          </Card>

          <Card title="Add a block">
            <form action={addLinkBlock} className="grid gap-3 sm:grid-cols-[1fr_1.4fr_auto_auto] sm:items-end">
              <Field label="Link title" name="title" placeholder="Watch on YouTube" required />
              <Field label="Where it goes" name="url" placeholder="youtube.com/@you" required />
              <Select label="Size" name="size" defaultValue="w">{(Object.keys(SIZE_LABEL) as BlockSize[]).map((s) => <option key={s} value={s}>{SIZE_LABEL[s]}</option>)}</Select>
              <Button kind="accent">Add link</Button>
            </form>
            <p className="mt-2 text-xs text-muted">Every link gets its own short link, so its clicks are counted.</p>

            <details className="mt-5 rounded-2xl border border-line">
              <summary className="cursor-pointer select-none px-4 py-3 text-sm font-semibold">More blocks: note, now, countdown, WhatsApp, tip jar, map…</summary>
              <form action={addBlock} className="grid gap-3 border-t border-line p-4 sm:grid-cols-2">
                <Select label="Type" name="kind" defaultValue="note">
                  {(["note", "heading", "now", "countdown", "whatsapp", "tip", "map", "video", "music", "photo"] as const).map((k) => <option key={k} value={k}>{BLOCK_KIND_LABEL[k]}</option>)}
                </Select>
                <Select label="Size" name="size" defaultValue="s">{(Object.keys(SIZE_LABEL) as BlockSize[]).map((s) => <option key={s} value={s}>{SIZE_LABEL[s]}</option>)}</Select>
                <Field label="Title" name="title" placeholder="Midnight in Lagos" />
                <Field label="Text (note, now)" name="text" placeholder="Listening to…" />
                <Field label="Link (tip, video, music, photo)" name="url" placeholder="paystack.com/pay/you" />
                <Field label="WhatsApp number" name="phone" placeholder="2348012345678" />
                <Field label="Pre-filled WhatsApp message" name="message" placeholder="Hi! I saw your page" />
                <Field label="Address (map)" name="address" placeholder="Lekki Phase 1, Lagos" />
                <Field label="Countdown to" name="at" type="datetime-local" />
                <Field label="Photo URL" name="image" placeholder="https://…" />
                <div className="sm:col-span-2"><Button kind="accent">Add block</Button></div>
              </form>
            </details>
          </Card>

          <Card title="Blocks" sub={`${blocks.length} on your page`}>
            {blocks.length === 0 ? (
              <Empty title="No blocks yet" body="Add your first link above." />
            ) : (
              <ul className="space-y-2.5">
                {blocks.map((b, i) => (
                  <li key={b.id} className={cx("flex flex-wrap items-center gap-2.5 rounded-2xl bg-app p-3", !b.visible && "opacity-50")}>
                    <Chip tone="muted">{BLOCK_KIND_LABEL[b.kind]}</Chip>
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold">{b.data.title || b.data.text || b.link?.title || "Untitled"}</span>
                    {b.link && <Chip>/l/{b.link.slug}</Chip>}
                    {page.layout === "bento" && (
                      <form action={setBlockSize} className="flex items-center gap-1">
                        <input type="hidden" name="id" value={b.id} />
                        <select name="size" defaultValue={b.size} className="rounded-lg border border-line bg-surface px-2 py-1.5 text-xs">
                          {(Object.keys(SIZE_LABEL) as BlockSize[]).map((s) => <option key={s} value={s}>{SIZE_LABEL[s]}</option>)}
                        </select>
                        <button className="rounded-lg px-2 py-1.5 text-xs font-semibold text-accent">Set</button>
                      </form>
                    )}
                    <div className="flex items-center">
                      <form action={moveBlock}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="dir" value="up" /><button aria-label="Move up" disabled={i === 0} className="rounded-lg p-1.5 text-muted hover:bg-subtle disabled:opacity-30"><ArrowUp size={16} /></button></form>
                      <form action={moveBlock}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="dir" value="down" /><button aria-label="Move down" disabled={i === blocks.length - 1} className="rounded-lg p-1.5 text-muted hover:bg-subtle disabled:opacity-30"><ArrowDown size={16} /></button></form>
                      <form action={toggleBlock}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="visible" value={String(!b.visible)} /><button aria-label={b.visible ? "Hide" : "Show"} className="rounded-lg p-1.5 text-muted hover:bg-subtle">{b.visible ? <Eye size={16} /> : <EyeOff size={16} />}</button></form>
                      <form action={deleteBlock}><input type="hidden" name="id" value={b.id} /><button aria-label="Delete" className="rounded-lg p-1.5 text-danger hover:bg-subtle"><Trash2 size={16} /></button></form>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <aside className="hidden xl:block">
          <div className="sticky top-8">
            <p className="mx-auto mb-3 w-fit rounded-full bg-surface px-3.5 py-1.5 text-xs font-semibold"><span className="mr-2 inline-block h-2 w-2 rounded-full bg-ok" />Live preview</p>
            <div className="mx-auto w-[360px] overflow-hidden rounded-[44px] border-8 border-ink bg-ink">
              <div className="h-[720px] overflow-y-auto rounded-[36px]"><PublicPage page={page} blocks={blocks} preview /></div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
