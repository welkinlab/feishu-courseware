// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { PhoneWatermark } from "@/components/reader/phone-watermark";

afterEach(cleanup);

describe("PhoneWatermark", () => {
  it("把手机号写入 CSS 平铺水印", () => {
    const { container } = render(<PhoneWatermark phone="13900139000" />);
    const watermark = container.firstElementChild as HTMLElement;

    expect(watermark).toHaveAttribute("aria-hidden", "true");
    expect(watermark.style.backgroundImage).toContain(
      encodeURIComponent("13900139000"),
    );
    expect(watermark.style.backgroundSize).toBe("360px 190px");
  });

  it("对特殊字符做 XML 转义", () => {
    const { container } = render(<PhoneWatermark phone={'1<>&"\''} />);
    const watermark = container.firstElementChild as HTMLElement;

    expect(watermark.style.backgroundImage).toContain(
      encodeURIComponent("&lt;&gt;&amp;&quot;&apos;"),
    );
  });
});
