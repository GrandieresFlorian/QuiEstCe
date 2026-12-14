import { z } from 'zod';

const booleanAttributeSchema = z.object({
  label: z.string().min(1),
  kind: z.literal('boolean'),
  question: z.string().min(1),
});

const enumAttributeSchema = z.object({
  label: z.string().min(1),
  kind: z.literal('enum'),
  values: z.array(z.string().min(1)).min(2),
  questionPrefix: z.string().min(1),
});

const attributeSchema = z.discriminatedUnion('kind', [
  booleanAttributeSchema,
  enumAttributeSchema,
]);

const characterSchema = z.object({
  id: z
    .string()
    .regex(/^[a-z0-9-]+$/, "L'id doit être en kebab-case (a-z, 0-9, -)."),
  name: z.string().min(1),
  image: z.string().min(1),
  attributes: z.record(
    z.string(),
    z.union([z.string(), z.boolean(), z.array(z.string())]),
  ),
});

const questionSchema = z.object({
  text: z.string().min(1),
  attribute: z.string().min(1),
  value: z.union([z.string(), z.boolean()]),
  autoEliminate: z.boolean().optional().default(true),
});

const deckSchema = z
  .object({
    id: z
      .string()
      .regex(/^[a-z0-9-]+$/, "L'id du deck doit être en kebab-case."),
    name: z.string().min(1),
    description: z.string().min(1),
    theme: z.string().min(1),
    cover: z.string().min(1),
    grid: z.object({
      cols: z.number().int().min(2).max(10),
      rows: z.number().int().min(2).max(10),
    }),
    attributes: z.record(z.string(), attributeSchema),
    characters: z.array(characterSchema).min(4),
    /** Questions personnalisées. Si absentes, elles sont générées depuis les attributs. */
    questions: z.array(questionSchema).optional(),
  })
  .superRefine((deck, ctx) => {
    const gridSize = deck.grid.cols * deck.grid.rows;
    const expected =
      deck.characters.length > 50 && gridSize === 50 ? 50 : deck.characters.length;
    if (gridSize !== expected) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message:
          deck.characters.length > 50
            ? `Pour un deck de plus de 50 personnages, la grille doit faire 50 cases (ex. 10×5) pour le tirage aléatoire. Grille actuelle : ${deck.grid.cols}×${deck.grid.rows} (${gridSize}).`
            : `La grille ${deck.grid.cols}×${deck.grid.rows} attend ${gridSize} personnages, mais ${deck.characters.length} sont fournis.`,
        path: ['grid'],
      });
    }

    const seen = new Set<string>();
    deck.characters.forEach((character, index) => {
      if (seen.has(character.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Id de personnage dupliqué : "${character.id}".`,
          path: ['characters', index, 'id'],
        });
      }
      seen.add(character.id);

      Object.entries(deck.attributes).forEach(([key, definition]) => {
        const value = character.attributes[key];
        if (value === undefined) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Le personnage "${character.id}" n'a pas d'attribut "${key}".`,
            path: ['characters', index, 'attributes', key],
          });
          return;
        }
        if (definition.kind === 'boolean' && typeof value !== 'boolean') {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `L'attribut "${key}" doit être un booléen pour "${character.id}".`,
            path: ['characters', index, 'attributes', key],
          });
        }
        if (definition.kind === 'enum') {
          const vals = Array.isArray(value) ? value : [value];
          if (
            vals.length === 0 ||
            vals.some((v) => typeof v !== 'string' || !definition.values.includes(v))
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: `Valeur invalide "${String(value)}" pour "${key}" (attendu : ${definition.values.join(', ')}).`,
              path: ['characters', index, 'attributes', key],
            });
          }
        }
      });
    });

    (deck.questions ?? []).forEach((question, index) => {
      const definition = deck.attributes[question.attribute];
      if (!definition) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Question liée à un attribut inconnu : "${question.attribute}".`,
          path: ['questions', index, 'attribute'],
        });
        return;
      }
      if (
        definition.kind === 'boolean' &&
        typeof question.value !== 'boolean'
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `La question "${question.text}" attend une valeur booléenne.`,
          path: ['questions', index, 'value'],
        });
      }
      if (
        definition.kind === 'enum' &&
        (typeof question.value !== 'string' ||
          !definition.values.includes(question.value))
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `La question "${question.text}" attend une valeur parmi ${definition.values.join(', ')}.`,
          path: ['questions', index, 'value'],
        });
      }
    });
  });

export type BooleanAttribute = z.infer<typeof booleanAttributeSchema>;
export type EnumAttribute = z.infer<typeof enumAttributeSchema>;
export type AttributeDefinition = z.infer<typeof attributeSchema>;
export type Character = z.infer<typeof characterSchema>;
export type DeckQuestionDefinition = z.infer<typeof questionSchema>;
export type Deck = z.infer<typeof deckSchema>;

export function parseDeck(input: unknown): Deck {
  return deckSchema.parse(input);
}
