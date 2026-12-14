import { Check, CheckCheck, Clock } from "lucide-react";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { receiptState } from "@/lib/message-actions";
import { useProfile, type Message } from "@/lib/zen";

type Peer = { user_id: string; last_read_at: string | null; last_delivered_at: string | null };
export function MessageInfo({ message, myId, peers, onClose }: { message: Message | null; myId: string; peers: Peer[]; onClose: () => void }) {
  return <Drawer open={!!message} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DrawerContent className="mx-auto max-w-2xl">
      <DrawerTitle className="px-6 pt-4 text-lg">Informações da mensagem</DrawerTitle>
      {message && <div className="space-y-4 px-6 py-5 pb-safe">
        <div className="flex items-center gap-3 text-sm"><Clock className="h-5 w-5 text-muted-foreground" /><div><p className="font-medium">Enviada</p><p className="text-muted-foreground">{new Date(message.created_at).toLocaleString("pt-PT")}</p></div></div>
        {message.sender_id === myId ? peers.length ? peers.map((peer) => <Recipient key={peer.user_id} message={message} peer={peer} />) : <p className="text-sm text-muted-foreground">Informações de entrega ainda não disponíveis.</p> : <p className="text-sm text-muted-foreground">As informações de entrega e leitura estão disponíveis ao remetente.</p>}
      </div>}
    </DrawerContent>
  </Drawer>;
}
function Recipient({ message, peer }: { message: Message; peer: Peer }) {
  const { data: profile } = useProfile(peer.user_id);
  const status = receiptState(message.created_at, peer);
  return <div className="flex items-center gap-3 border-t pt-3 text-sm">
    {status === "sent" ? <Check className="h-5 w-5 text-muted-foreground" /> : <CheckCheck className={status === "read" ? "h-5 w-5 text-online" : "h-5 w-5 text-muted-foreground"} />}
    <div><p className="font-medium">{profile?.full_name || "Participante"}</p><p className="text-muted-foreground">{status === "read" ? "Lida" : status === "delivered" ? "Entregue" : "Ainda não entregue"}</p>{!peer.last_read_at && <p className="text-xs text-muted-foreground">Leitura não disponível</p>}</div>
  </div>;
}
