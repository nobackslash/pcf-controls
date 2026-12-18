import { stripBraces } from "../core/text";
import type { RecordRef } from "./service";

interface ContextInfo {
  entityId?: string;
  entityTypeName?: string;
}

interface PageLike {
  entityId?: string;
  entityTypeName?: string;
  getClientUrl?: () => string;
}

interface PageInput {
  pageType?: string;
  entityName?: string;
  entityId?: string;
}

type XrmLike = {
  Utility?: {
    getPageContext?: () => { input?: PageInput };
    getGlobalContext?: () => { getClientUrl?: () => string };
  };
};

function xrm(): XrmLike | undefined {
  return (window as unknown as { Xrm?: XrmLike }).Xrm;
}

function toRef(entityName?: string, id?: string): RecordRef | null {
  const clean = stripBraces(id ?? "").trim();
  if (!entityName || !clean) return null;
  return { entityName, id: clean };
}

/**
 * Registro do formulário. Tenta, nesta ordem, o contexto do controle, o `context.page` e o
 * contexto da página do Xrm. Os dois últimos pegam o GUID de um registro recém-criado, que o
 * `contextInfo` às vezes só recebe quando o formulário é recarregado.
 *
 * @returns `null` em registro novo, ainda não salvo.
 */
export function resolveRecord(context: ComponentFramework.Context<unknown>): RecordRef | null {
  const info = (context.mode as unknown as { contextInfo?: ContextInfo }).contextInfo;
  const page = (context as unknown as { page?: PageLike }).page;

  let input: PageInput | undefined;
  try {
    input = xrm()?.Utility?.getPageContext?.()?.input;
  } catch {
    input = undefined;
  }

  return (
    toRef(info?.entityTypeName, info?.entityId) ??
    toRef(page?.entityTypeName, page?.entityId) ??
    (input?.pageType === "entityrecord" ? toRef(input.entityName, input.entityId) : null)
  );
}

/** Endereço do ambiente; vazio faz as chamadas usarem a origem da página. */
export function resolveClientUrl(context: ComponentFramework.Context<unknown>): string {
  try {
    const page = (context as unknown as { page?: PageLike }).page;
    const fromPage = page?.getClientUrl?.();
    if (fromPage) return fromPage;
    const fromXrm = xrm()?.Utility?.getGlobalContext?.()?.getClientUrl?.();
    if (fromXrm) return fromXrm;
  } catch {
    // sem Xrm (harness local): usa a origem
  }
  return "";
}
