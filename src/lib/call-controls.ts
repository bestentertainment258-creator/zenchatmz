export function canStartPrivateCall(memberCount: number, blocked: boolean, active: boolean) {
  return memberCount === 2 && !blocked && !active;
}

export function formatCallDuration(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  return `${Math.floor(value / 60).toString().padStart(2, "0")}:${(value % 60).toString().padStart(2, "0")}`;
}

export async function checkCallPermissions(video: boolean) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Este navegador não permite chamadas. Abra o ZenChat no Safari ou Chrome atualizado.");
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video });
    stream.getTracks().forEach((track) => track.stop());
  } catch {
    throw new Error(video ? "Permita o acesso ao microfone e à câmara para fazer a videochamada." : "Permita o acesso ao microfone para fazer a chamada.");
  }
}