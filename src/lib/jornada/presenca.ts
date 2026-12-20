export type Marca = { athleteId: string; isGoalkeeper: boolean };

export type PlanoPresenca = {
  /** entram na lista do dia */
  add: Marca[];
  /** saem da lista do dia */
  remove: string[];
  /** já estavam na lista e passam a ser goleiros */
  goalkeeperOn: string[];
  /** já estavam na lista e deixam de ser goleiros */
  goalkeeperOff: string[];
};

/**
 * O que gravar para a lista do dia ficar como o admin montou: só a diferença para o que
 * já está no banco. Quem continua na lista não é apagado e regravado, para manter time,
 * tier e vaga de goleiro.
 */
export function planPresence(current: Marca[], desired: Marca[]): PlanoPresenca {
  const now = new Map(current.map((m) => [m.athleteId, m.isGoalkeeper]));
  const want = new Map(desired.map((m) => [m.athleteId, m.isGoalkeeper]));
  const plan: PlanoPresenca = { add: [], remove: [], goalkeeperOn: [], goalkeeperOff: [] };

  for (const [athleteId, isGoalkeeper] of want) {
    if (!now.has(athleteId)) plan.add.push({ athleteId, isGoalkeeper });
    else if (now.get(athleteId) !== isGoalkeeper) (isGoalkeeper ? plan.goalkeeperOn : plan.goalkeeperOff).push(athleteId);
  }
  for (const athleteId of now.keys()) if (!want.has(athleteId)) plan.remove.push(athleteId);
  return plan;
}
