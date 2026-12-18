/** Plain words for forms (limits and editing). */

/** The question asked before the questions of a published form with answers are changed. */
export const EDIT_FORM_WITH_ANSWERS = (answers: number) =>
  `This form has ${answers.toLocaleString("en-GB")} ${answers === 1 ? "answer" : "answers"}. Changing questions can make them hard to read. Make a copy instead?`;
