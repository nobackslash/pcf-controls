import * as React from "react";
import { AreaPicker } from "./components/AreaPicker";
import { toSelectionMode } from "./components/buffer";
import { loadTree } from "./data/loadTree";
import type { TreeData } from "./core/types";
import type { IInputs, IOutputs } from "./generated/ManifestTypes";

/** MaxLength sugerido pela spec §2.3 quando a plataforma não informa o da coluna. */
const DEFAULT_MAX_LENGTH = 100000;

type Property = ComponentFramework.PropertyTypes.Property;

export class AreaHierarchyPicker
  implements ComponentFramework.ReactControl<IInputs, IOutputs>
{
  private notifyOutputChanged!: () => void;

  /** Estado corrente do controle — o que `getOutputs` devolve. */
  private names: string | null = null;
  private ids: string | null = null;

  /**
   * Último valor emitido pelo próprio controle. `updateView` roda a cada mudança em qualquer
   * coisa do form; sem essa guarda, o valor que volta da plataforma sobrescreve uma seleção
   * em andamento (spec §9).
   */
  private lastEmittedNames: string | null = null;
  private lastEmittedIds: string | null = null;

  /** `false` quando a propriedade espelho não foi mapeada a uma coluna (degradação graciosa). */
  private idsBound = false;

  public init(
    context: ComponentFramework.Context<IInputs>,
    notifyOutputChanged: () => void,
  ): void {
    this.notifyOutputChanged = notifyOutputChanged;
    context.mode.trackContainerResize(true);
  }

  public updateView(context: ComponentFramework.Context<IInputs>): React.ReactElement {
    const parameters = context.parameters;

    const rawNames = toValue(parameters.selectionValue);
    this.idsBound = isBound(parameters.selectionIds);
    const rawIds = this.idsBound ? toValue(parameters.selectionIds) : null;

    // Só adota o valor da plataforma quando ele diverge do que este controle emitiu.
    if (rawNames !== this.lastEmittedNames) this.names = rawNames;
    if (rawIds !== this.lastEmittedIds) this.ids = rawIds;

    const security = parameters.selectionValue.security;
    const disabled = context.mode.isControlDisabled || security?.editable === false;
    const readable = security?.readable !== false;

    return React.createElement(AreaPicker, {
      namesValue: this.names,
      idsValue: this.ids,
      disabled,
      readable,
      maxLength: maxLengthOf(parameters.selectionValue),
      mode: toSelectionMode(parameters.selectionMode?.raw),
      title: text(parameters.dialogTitle),
      loadTree: (): Promise<TreeData> =>
        loadTree({
          webAPI: context.webAPI,
          level1Entity: text(parameters.level1Entity),
          level2Entity: text(parameters.level2Entity),
          level3Entity: text(parameters.level3Entity),
          nameAttribute: text(parameters.nameAttribute),
          level2ParentAttribute: text(parameters.level2ParentAttribute),
          level3ParentAttribute: text(parameters.level3ParentAttribute),
        }),
      onCommit: (names: string | null, ids: string | null): void => {
        this.names = names;
        this.ids = ids;
        this.lastEmittedNames = names;
        this.lastEmittedIds = ids;
        this.notifyOutputChanged();
      },
    });
  }

  public getOutputs(): IOutputs {
    const outputs: IOutputs = {
      // `null` limpa a coluna; string vazia deixaria o `required` do form passar batido.
      selectionValue: this.names as unknown as string,
    };
    if (this.idsBound) outputs.selectionIds = this.ids as unknown as string;
    return outputs;
  }

  public destroy(): void {
    // Nada a liberar: o React é desmontado pela plataforma e não há listener global.
  }
}

function toValue(property: { raw?: string | null } | undefined): string | null {
  const raw = property?.raw;
  return raw === undefined || raw === null || raw === "" ? null : raw;
}

function text(property: { raw?: string | null } | undefined): string {
  return property?.raw ?? "";
}

/**
 * Uma propriedade bound não mapeada chega com `attributes` indefinido e `raw` nulo. É o que
 * permite o controle rodar sem a coluna espelho (spec §7.4).
 */
function isBound(property: Property | undefined): boolean {
  if (!property) return false;
  const attributes = (property as { attributes?: { LogicalName?: string } }).attributes;
  return Boolean(attributes && attributes.LogicalName);
}

function maxLengthOf(property: Property): number {
  const attributes = (property as { attributes?: { MaxLength?: number } }).attributes;
  const max = attributes?.MaxLength;
  return typeof max === "number" && max > 0 ? max : DEFAULT_MAX_LENGTH;
}
