/** Collection that info card records are stored in. Placeholder until the project decides its Lexicon root. */
export const INFO_CARD_COLLECTION = "no.demokratiloftet.info.card";

/** A single labelled fact on a card, e.g. label "Address", value "Storgata 1". */
export type InfoFact = {
  label: string;
  value: string;
};

/** A link on a card. `label` is the text shown, `url` is where it points. */
export type InfoLink = {
  label: string;
  url: string;
};

/** An info card as stored in the PDS. */
export type InfoCardRecord = {
  /** Always the collection name. Every AT Protocol record carries its type. */
  $type: typeof INFO_CARD_COLLECTION;

  /** Heading shown on the card. */
  title: string;

  /**
   * The context the card belongs to, such as a place or event, so an app can
   * pick out the cards for one context. Can be a DID, a handle or any other
   * identifier that makes sense to the consuming app.
   */
  context: string;

  /** Section the card belongs to. Shown as a heading, and cards are grouped by it. */
  section: string;

  /**
   * Position of the card within its section. Must be an integer.
   * Lower numbers are shown first; cards with the same value are sorted by title.
   */
  order: number;

  /** Optional body text shown below the title. */
  description?: string;

  facts?: InfoFact[];

  links?: InfoLink[];

  /**
   * Who the card is shown to. Missing or empty means everyone; otherwise only
   * users with at least one of these roles.
   *
   * This only controls what the app shows. Records in a PDS repo can be read by
   * anyone, so do not put private information on a card.
   */
  audience?: string[];

  /** ISO 8601 timestamp of when the card was created. */
  createdAt: string;

  /** ISO 8601 timestamp of when the card was last updated. */
  updatedAt?: string;
};

/** An info card as returned to the app: the stored record plus its address. */
export type InfoCard = {
  /** The record's at:// URI, assigned by the PDS. */
  uri: string;
  /**
   * The record's content hash, assigned by the PDS. Used with `swapRecord` to
   * avoid overwriting newer changes.
   */
  cid?: string;
  value: InfoCardRecord;
};
