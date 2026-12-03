import { RentSavvyAppScreen } from "./rent-savvy-app-screen";

export interface MonthlyPaymentRange {
  low: number;
  high: number;
}

function amount(text: string | undefined): number {
  return Number((text ?? "").replace(/[^\d.]/g, ""));
}

export class BrokerAppCalculatorPage extends RentSavvyAppScreen {
  async enterAnnualListingPrice(price: number): Promise<void> {
    await this.fillByHint("0.00", String(price));
    await this.hideKeyboard();
    await this.waitForText("Landlord receives");
  }

  async chooseDiscount(option: string): Promise<void> {
    await this.tapDescription(option);
    await this.driver.pause(800);
  }

  async toggleSinglePaymentDiscount(): Promise<void> {
    await this.tapDescription("Single payment discount toggle");
    await this.driver.pause(800);
  }

  async singlePaymentDiscountIsOn(): Promise<boolean> {
    return (await this.byDescription("Single payment discount toggle").getAttribute("checked")) === "true";
  }

  async landlordReceives(): Promise<number> {
    const [value] = await this.valuesAfter("One payment", 1);
    return amount(value);
  }

  async estimatedMonthlyPayment(): Promise<MonthlyPaymentRange> {
    const [low, separator, high] = await this.valuesAfter("Estimated monthly payment", 3);
    if (separator !== "-") {
      return { low: amount(low), high: Number.NaN };
    }
    return { low: amount(low), high: amount(high) };
  }
}
