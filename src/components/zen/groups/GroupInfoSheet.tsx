import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Loader2, LogOut, MoreVertical, Pencil, ShieldCheck, ShieldOff, Trash2, UserMinus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ZenAvatar } from "@/components/zen/Avatar";
import { Field, inputClass } from "@/components/zen/Field";
import { ToggleRow } from "@/components/zen/settings/Panel";
import { MemberPicker, type PickedUser } from "./MemberPicker";
import { updateGroupInfo, uploadGroupPhoto, type GroupMember } from "@/lib/groups";
import { errorText } from "@/lib/zen";
import { cn } from "@/lib/utils";

export interface GroupInfo {
  id: string;
  title: string | null;
  description: string | null;
  avatar_url: string | null;
  only_admins_send: boolean;
  only_admins_edit: boolean;
}

export function GroupInfoSheet({
  open,
  onOpenChange,
  info,
  members,
  myId,
  onGone,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  info: GroupInfo;
  members: GroupMember[];
  myId: string;
  onGone: () => void;
}) {
  const qc = useQueryClient();
  const isAdmin = members.some((m) => m.user_id === myId && m.role === "admin");
  const canEdit = isAdmin || !info.only_admins_edit;
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [adding, setAdding] = useState(false);
  const [picked, setPicked] = useState<PickedUser[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<"leave" | "delete" | null>(null);
  const photoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) {
      setEditing(false);
      setAdding(false);
      setPicked([]);
    }
  }, [open]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["conversation-info", info.id] });
    qc.invalidateQueries({ queryKey: ["group-members", info.id] });
    qc.invalidateQueries({ queryKey: ["conv-members", info.id] });
    qc.invalidateQueries({ queryKey: ["messages", info.id] });
    qc.invalidateQueries({ queryKey: ["conversations"] });
  };

  const run = async (fn: () => PromiseLike<{ error: unknown }> | Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      const res = (await fn()) as { error?: unknown } | undefined;
      if (res && typeof res === "object" && "error" in res && res.error) throw res.error;
      if (ok) toast.success(ok);
      refresh();
      return true;
    } catch (e) {
      toast.error(errorText(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const startEdit = () => {
    setTitle(info.title ?? "");
    setDescription(info.description ?? "");
    setEditing(true);
  };

  const saveInfo = async () => {
    if (!title.trim()) {
      toast.error("Dê um nome ao grupo.");
      return;
    }
    if (await run(() => updateGroupInfo(info.id, title.trim(), description.trim(), info.avatar_url), "Grupo atualizado.")) setEditing(false);
  };

  const changePhoto = async (file: File | undefined) => {
    if (!file) return;
    await run(async () => {
      const path = await uploadGroupPhoto(info.id, file);
      await updateGroupInfo(info.id, info.title ?? "", info.description ?? "", path);
    }, "Fotografia do grupo atualizada.");
  };

  const addMembers = async () => {
    const ok = await run(() => supabase.rpc("add_group_members", { conv: info.id, p_members: picked.map((p) => p.id) }), "Participantes adicionados.");
    if (ok) {
      setAdding(false);
      setPicked([]);
    }
  };

  const leave = async () => {
    setConfirm(null);
    if (await run(() => supabase.rpc("leave_group", { conv: info.id }), "Saiu do grupo.")) onGone();
  };

  const remove = async () => {
    setConfirm(null);
    if (await run(() => supabase.rpc("delete_group", { conv: info.id }), "Grupo eliminado.")) onGone();
  };

  const name = info.title || "Grupo";

  return (
    <>
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="mx-auto max-h-[92dvh] max-w-2xl">
          <DrawerTitle className="sr-only">Dados do grupo</DrawerTitle>
          <div className="overflow-y-auto px-5 pb-safe">
            <div className="flex flex-col items-center pt-4 text-center">
              <button
                type="button"
                disabled={!canEdit || busy}
                onClick={() => photoRef.current?.click()}
                className="relative"
                aria-label="Mudar fotografia do grupo"
              >
                <ZenAvatar bucket="chat-media" path={info.avatar_url} name={name} className="h-24 w-24" />
                {canEdit && (
                  <span className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border-2 border-background bg-gradient-brand text-primary-foreground">
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                  </span>
                )}
              </button>
              <input ref={photoRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void changePhoto(e.target.files?.[0]); e.target.value = ""; }} />

              {editing ? (
                <div className="mt-4 w-full space-y-3 text-left">
                  <Field label="Nome do grupo">
                    <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value.slice(0, 60))} />
                  </Field>
                  <Field label="Descrição">
                    <textarea className={cn(inputClass, "h-20 resize-none py-3")} value={description} onChange={(e) => setDescription(e.target.value.slice(0, 300))} />
                  </Field>
                  <div className="flex gap-2">
                    <Button variant="outline" className="flex-1" onClick={() => setEditing(false)}>Cancelar</Button>
                    <Button variant="brand" className="flex-1" onClick={saveInfo} disabled={busy}>
                      {busy && <Loader2 className="animate-spin" />} Guardar
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <h2 className="mt-3 flex items-center gap-2 text-xl font-bold">
                    {name}
                    {canEdit && (
                      <button type="button" onClick={startEdit} aria-label="Editar grupo" className="rounded-full p-1 text-muted-foreground hover:bg-muted">
                        <Pencil className="h-4 w-4" />
                      </button>
                    )}
                  </h2>
                  <p className="text-sm text-muted-foreground">Grupo · {members.length} participantes</p>
                  {info.description && <p className="mt-3 whitespace-pre-wrap text-sm">{info.description}</p>}
                </>
              )}
            </div>

            <section className="mt-6">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Participantes</h3>
                {isAdmin && !adding && (
                  <button type="button" onClick={() => setAdding(true)} className="flex items-center gap-1 text-sm font-medium text-primary">
                    <UserPlus className="h-4 w-4" /> Adicionar
                  </button>
                )}
              </div>
              {adding && (
                <div className="mb-3 rounded-2xl border p-3">
                  <MemberPicker myId={myId} exclude={members.map((m) => m.user_id)} selected={picked} onChange={setPicked} />
                  <div className="mt-3 flex gap-2">
                    <Button variant="outline" className="flex-1" onClick={() => { setAdding(false); setPicked([]); }}>Cancelar</Button>
                    <Button variant="brand" className="flex-1" onClick={addMembers} disabled={busy || !picked.length}>
                      {busy && <Loader2 className="animate-spin" />} Adicionar {picked.length > 0 && `(${picked.length})`}
                    </Button>
                  </div>
                </div>
              )}
              <ul className="divide-y rounded-2xl border">
                {members.map((m) => {
                  const me = m.user_id === myId;
                  const admin = m.role === "admin";
                  return (
                    <li key={m.user_id} className="flex items-center gap-3 px-3 py-2.5">
                      <ZenAvatar path={m.avatar_url} name={m.full_name} className="h-10 w-10" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{me ? "Você" : m.full_name || "Utilizador"}</span>
                      </span>
                      {admin && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground">Admin</span>}
                      {isAdmin && !me && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button type="button" aria-label={`Opções para ${m.full_name}`} className="rounded-full p-1.5 hover:bg-muted">
                              <MoreVertical className="h-4 w-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onSelect={() =>
                                run(
                                  () => supabase.rpc("set_group_admin", { conv: info.id, uid: m.user_id, make_admin: !admin }),
                                  admin ? "Deixou de ser administrador." : "Agora é administrador.",
                                )
                              }
                            >
                              {admin ? <ShieldOff /> : <ShieldCheck />} {admin ? "Retirar administrador" : "Tornar administrador"}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive"
                              onSelect={() => run(() => supabase.rpc("remove_group_member", { conv: info.id, uid: m.user_id }), "Participante removido.")}
                            >
                              <UserMinus /> Remover do grupo
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            {isAdmin && (
              <section className="mt-6">
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Permissões</h3>
                <div className="divide-y">
                  <ToggleRow
                    label="Só administradores enviam mensagens"
                    checked={info.only_admins_send}
                    disabled={busy}
                    onChange={(v) => void run(() => supabase.rpc("set_group_permissions", { conv: info.id, p_only_admins_send: v, p_only_admins_edit: info.only_admins_edit }))}
                  />
                  <ToggleRow
                    label="Só administradores editam o grupo"
                    text="Nome, descrição e fotografia."
                    checked={info.only_admins_edit}
                    disabled={busy}
                    onChange={(v) => void run(() => supabase.rpc("set_group_permissions", { conv: info.id, p_only_admins_send: info.only_admins_send, p_only_admins_edit: v }))}
                  />
                </div>
              </section>
            )}

            <div className="mt-6 space-y-1 pb-6">
              <button type="button" onClick={() => setConfirm("leave")} className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left font-medium text-destructive hover:bg-destructive/10">
                <LogOut className="h-5 w-5" /> Sair do grupo
              </button>
              {isAdmin && (
                <button type="button" onClick={() => setConfirm("delete")} className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left font-medium text-destructive hover:bg-destructive/10">
                  <Trash2 className="h-5 w-5" /> Eliminar grupo
                </button>
              )}
            </div>
          </div>
        </DrawerContent>
      </Drawer>

      <AlertDialog open={!!confirm} onOpenChange={(v) => !v && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm === "delete" ? "Eliminar o grupo?" : "Sair do grupo?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "delete"
                ? "O grupo e todas as mensagens são apagados para todos os participantes. Esta ação é definitiva."
                : "Deixa de receber as mensagens deste grupo."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <Button variant="destructive" onClick={confirm === "delete" ? remove : leave} disabled={busy}>
              {confirm === "delete" ? "Eliminar" : "Sair"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
