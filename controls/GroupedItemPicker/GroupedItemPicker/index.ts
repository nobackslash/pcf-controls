import * as React from "react";
import { ItemPicker } from "./components/ItemPicker";
import type { GroupMode } from "./core/types";
import { resolveClientUrl, resolveRecord } from "./data/record";
import { createService, type PickerService } from "./data/service";
import type { IInputs, IOutputs } from "./generated/ManifestTypes";

/** Tamanho usado quando a plataforma não informa o da coluna de resumo. */
const DEFAULT_MAX_LENGTH = 4000;

type Property = ComponentFramework.PropertyTypes.Property;

export class GroupedItemPicker
  implements ComponentFramework.ReactControl<IInputs, IOutputs>
{
  private service: PickerService | null = null;
  private serviceKey = "";

  public init(context: ComponentFramework.Context<IInputs>): void {
    context.mode.trackContainerResize(true);
  }

  public updateView(context: ComponentFramework.Context<IInputs>): React.ReactElement {
    const parameters = context.parameters;
    const config = {
      groupEntity: text(parameters.groupEntity),
      itemEntity: text(parameters.itemEntity),
      relationshipName: text(parameters.relationshipName),
      groupLookup: text(parameters.groupLookup),
    };

    // Um serviço por configuração: guarda o cache de metadados entre os updateView.
    const key = JSON.stringify(config);
    if (!this.service || key !== this.serviceKey) {
      this.service = createService(
        {
          webAPI: context.webAPI,
          getEntityMetadata: (entity) => context.utils.getEntityMetadata(entity),
          fetch: (url, init) => window.fetch(url, init),
          clientUrl: resolveClientUrl(context),
        },
        config,
      );
      this.serviceKey = key;
    }

    const summary = parameters.summaryValue;
    const security = summary.security;
    const disabled = context.mode.isControlDisabled || security?.editable === false;

    return React.createElement(ItemPicker, {
      record: resolveRecord(context),
      service: this.service,
      mode: toMode(parameters.groupMode?.raw),
      title: text(parameters.dialogTitle),
      disabled,
      readable: security?.readable !== false,
      savedSummary: summary.raw || null,
      summaryAttribute: logicalName(summary),
      summaryMaxLength: maxLengthOf(summary),
    });
  }

  /**
   * Nada a devolver: a escolha é gravada direto na relação N:N e o resumo vai por
   * `updateRecord`, para o formulário não ficar com alteração pendente.
   */
  public getOutputs(): IOutputs {
    return {};
  }

  public destroy(): void {
    // O React é desmontado pela plataforma e não há listener global.
  }
}

function text(property: { raw?: string | null } | undefined): string {
  return property?.raw ?? "";
}

function toMode(raw: string | null | undefined): GroupMode {
  return raw === "multiple" ? "multiple" : "single";
}

function logicalName(property: Property): string | null {
  const attributes = (property as { attributes?: { LogicalName?: string } }).attributes;
  return attributes?.LogicalName || null;
}

function maxLengthOf(property: Property): number {
  const attributes = (property as { attributes?: { MaxLength?: number } }).attributes;
  const max = attributes?.MaxLength;
  return typeof max === "number" && max > 0 ? max : DEFAULT_MAX_LENGTH;
}
