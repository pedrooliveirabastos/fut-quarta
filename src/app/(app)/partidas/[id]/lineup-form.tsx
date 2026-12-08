"use client";

import { useActionState, useState } from "react";
import { buttonClass, cx, FormMessage } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { setMatchPlayersAction, type LineupState } from "../../actions";

type Member = { userId: string; name: string; playing: boolean };

const initialState: LineupState = {};

/**
 * Escalação. "seen" leva quem aparecia marcado quando a tela foi aberta: só o
 * que VOCÊ marcou ou desmarcou é alterado (não desfaz o que outro admin salvou).
 */
export function LineupForm({
  matchId,
  members,
  variant,
}: {
  matchId: string;
  members: Member[];
  variant: "primary" | "ghost";
}) {
  const [state, action] = useActionState(setMatchPlayersAction.bind(null, matchId), initialState);
  const [dismissed, setDismissed] = useState<LineupState>();
  const pending = state === dismissed ? undefined : state.pending;

  if (pending) {
    return (
      <form action={action} className="flex flex-col gap-4">
        {pending.seen.map((id) => (
          <input key={id} type="hidden" name="seen" value={id} />
        ))}
        {pending.selected.map((id) => (
          <input key={id} type="hidden" name="players" value={id} />
        ))}
        <div role="alert" className="tipo-texto flex flex-col gap-2">
          <p className="font-semibold">Tirar da escalação apaga as estatísticas desta partida:</p>
          <ul className="divide-y divide-divisoria">
            {pending.removals.map((r) => (
              <li key={r.userId} className="py-2">
                {r.name}: {r.goals} gols · {r.assists} assist.
                <input type="hidden" name="confirmed" value={`${r.userId}:${r.goals}:${r.assists}`} />
              </li>
            ))}
          </ul>
        </div>
        <SubmitButton variant={variant} pendingText="Salvando…">
          Apagar e salvar
        </SubmitButton>
        <button type="button" onClick={() => setDismissed(state)} className={cx(buttonClass("ghost"), "w-full")}>
          Cancelar
        </button>
      </form>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      {members
        .filter((m) => m.playing)
        .map((m) => (
          <input key={m.userId} type="hidden" name="seen" value={m.userId} />
        ))}
      <ul className="divide-y divide-divisoria">
        {members.map((m) => (
          <li key={m.userId}>
            <label className="tipo-texto flex min-h-toque items-center gap-3 py-2">
              <input
                type="checkbox"
                name="players"
                value={m.userId}
                defaultChecked={m.playing}
                className="size-5 accent-musgo"
              />
              {m.name}
            </label>
          </li>
        ))}
      </ul>
      <FormMessage ok={state.ok} message={state.message} />
      <SubmitButton variant={variant} pendingText="Salvando…">
        Salvar escalação
      </SubmitButton>
    </form>
  );
}
