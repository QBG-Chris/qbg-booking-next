import { Archivo, Bodoni_Moda, Fraunces, Jost, Marcellus, Nunito } from "next/font/google";

// Browsers only download the ones a page's look uses, so none of them are preloaded.
const nunito = Nunito({ subsets: ["latin"], variable: "--font-nunito", preload: false });
const jost = Jost({ subsets: ["latin"], variable: "--font-jost", preload: false });
const bodoni = Bodoni_Moda({
  subsets: ["latin"],
  variable: "--font-bodoni",
  axes: ["opsz"],
  preload: false,
});
const marcellus = Marcellus({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-marcellus",
  preload: false,
});
const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  axes: ["wdth"],
  preload: false,
});
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  axes: ["SOFT", "opsz"],
  preload: false,
});

/** Makes the fonts in looks.css available. */
export const lookFonts = [nunito, jost, bodoni, marcellus, archivo, fraunces]
  .map((font) => font.variable)
  .join(" ");
