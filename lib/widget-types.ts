/** Shapes shared by the public API (server) and the embeddable widget (browser). Types only. */
export interface PublicWidgetConfig {
  /** False until the assistant is published: the widget then stays invisible. */
  available: boolean;
  title: string;
  accentColor: string;
  position: "left" | "right";
  welcomeMessage: string;
  placeholder: string;
  suggestedQuestions: string[];
  poweredBy: { name: string; url: string } | null;
}
