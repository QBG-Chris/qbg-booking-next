import type { Service } from "./models";

/** One photo of the stylist's work, or a before and after. */
export type PortfolioPhoto = {
  id: string;
  /** Missing for a photo of finished work on its own. */
  before: string | null;
  after: string;
  caption: string | null;
  serviceId: string | null;
};

/** The service that "Book this look" books. None once the stylist stops offering it. */
export const portfolioService = (photo: PortfolioPhoto, services: Service[]) =>
  services.find((service) => service.id === photo.serviceId);

/** What a photo is called where there's only room for words. */
export const portfolioTitle = (photo: PortfolioPhoto, service?: Service) =>
  photo.caption || service?.name || "Recent work";

/**
 * Tells the stylist which photo someone chose. It goes in the notes, where the client can read and
 * change it before sending.
 */
export function portfolioNote(photo: PortfolioPhoto, service?: Service) {
  const title = photo.caption || service?.name;
  return title
    ? `I’d love something like “${title}” from your portfolio.`
    : "I’d love something like a photo in your portfolio.";
}
