/**
 * Associação e desassociação N:N pela Web API do Dataverse.
 *
 * A `context.webAPI` do PCF só faz CRUD de registro; não tem associate. Por isso as duas
 * operações vão por `fetch`, na mesma origem do app, com a sessão do usuário.
 */

export const API_PATH = "/api/data/v9.2/";

export interface RelationshipTarget {
  /** Endereço do ambiente, sem barra no fim. Vazio usa a origem da página. */
  clientUrl: string;
  /** EntitySetName do registro do formulário, ex.: `msdyn_projects`. */
  recordSet: string;
  recordId: string;
  relationshipName: string;
  /** EntitySetName do item. */
  itemSet: string;
}

function apiBase(clientUrl: string): string {
  return clientUrl.replace(/\/+$/, "") + API_PATH;
}

export function associateUrl(target: RelationshipTarget): string {
  return (
    apiBase(target.clientUrl) +
    target.recordSet +
    "(" +
    target.recordId +
    ")/" +
    target.relationshipName +
    "/$ref"
  );
}

export function associateBody(target: RelationshipTarget, itemId: string): string {
  return JSON.stringify({
    "@odata.id": apiBase(target.clientUrl) + target.itemSet + "(" + itemId + ")",
  });
}

export function disassociateUrl(target: RelationshipTarget, itemId: string): string {
  return (
    apiBase(target.clientUrl) +
    target.recordSet +
    "(" +
    target.recordId +
    ")/" +
    target.relationshipName +
    "(" +
    itemId +
    ")/$ref"
  );
}

const HEADERS: Record<string, string> = {
  Accept: "application/json",
  "Content-Type": "application/json; charset=utf-8",
  "OData-MaxVersion": "4.0",
  "OData-Version": "4.0",
};

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/** Mensagem do erro da Web API, que vem em `{ error: { message } }`. */
async function errorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    if (body?.error?.message) return body.error.message;
  } catch {
    // corpo vazio ou não JSON: fica o status
  }
  return "HTTP " + response.status + (response.statusText ? " " + response.statusText : "");
}

export async function associate(
  fetchFn: FetchLike,
  target: RelationshipTarget,
  itemId: string,
): Promise<void> {
  const response = await fetchFn(associateUrl(target), {
    method: "POST",
    headers: HEADERS,
    credentials: "same-origin",
    body: associateBody(target, itemId),
  });
  if (!response.ok) throw new Error(await errorMessage(response));
}

/** 404 conta como sucesso: o vínculo já não existia, que é o estado desejado. */
export async function disassociate(
  fetchFn: FetchLike,
  target: RelationshipTarget,
  itemId: string,
): Promise<void> {
  const response = await fetchFn(disassociateUrl(target, itemId), {
    method: "DELETE",
    headers: HEADERS,
    credentials: "same-origin",
  });
  if (!response.ok && response.status !== 404) throw new Error(await errorMessage(response));
}
