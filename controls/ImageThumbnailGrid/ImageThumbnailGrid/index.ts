import * as React from "react";
import { ImageShape, ThumbnailGrid, ThumbnailGridProps } from "./components/ThumbnailGrid";
import { DataSetPager } from "./core/paging";
import { resolveParentContext } from "./core/parent";
import { IInputs, IOutputs } from "./generated/ManifestTypes";

export class ImageThumbnailGrid implements ComponentFramework.ReactControl<IInputs, IOutputs> {
  private readonly pager = new DataSetPager();

  public init(context: ComponentFramework.Context<IInputs>): void {
    context.mode.trackContainerResize(true);
  }

  public updateView(context: ComponentFramework.Context<IInputs>): React.ReactElement {
    const { parameters } = context;
    this.pager.step(parameters.records);

    const props: ThumbnailGridProps = {
      dataset: parameters.records,
      webAPI: context.webAPI,
      navigation: context.navigation,
      imageColumn: parameters.imageColumn.raw ?? "",
      thumbnailSize: parameters.thumbnailSize.raw ?? 48,
      thumbnailMargin: parameters.thumbnailMargin.raw ?? 4,
      imageShape: (parameters.imageShape.raw ?? "rounded") as ImageShape,
      parentLookupColumn: parameters.parentLookupColumn.raw ?? "",
      parentContext: resolveParentContext(context.mode),
    };
    return React.createElement(ThumbnailGrid, props);
  }

  public getOutputs(): IOutputs {
    return {};
  }

  public destroy(): void {
    // Nada a liberar.
  }
}
