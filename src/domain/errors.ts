export interface InsufficientStockDetails {
  productId: number;
  saleId: number;
  saleDate: string;
  requested: number;
  /** Сколько оставалось на дату продажи с учётом более ранних продаж */
  available: number;
}

export class InsufficientStockError extends Error {
  readonly code = "INSUFFICIENT_STOCK";
  readonly productId: number;
  readonly saleId: number;
  readonly saleDate: string;
  readonly requested: number;
  readonly available: number;

  constructor(details: InsufficientStockDetails) {
    super(
      `Недостаточно товара ${details.productId} для продажи ${details.saleId} ` +
        `от ${details.saleDate}: нужно ${details.requested}, доступно ${details.available}`,
    );
    this.name = "InsufficientStockError";
    this.productId = details.productId;
    this.saleId = details.saleId;
    this.saleDate = details.saleDate;
    this.requested = details.requested;
    this.available = details.available;
  }
}
