import Joi from 'joi';

/** The page and pageSize rules of a list route, to spread into its query schema. */
export function paging(defaultSize) {
  return {
    page: Joi.number().integer().min(1).default(1),
    pageSize: Joi.number().integer().min(1).max(100).default(defaultSize),
  };
}

/** A filter that finds the text in any of the fields, ignoring case. No text means no filter. */
export function textFilter(text, fields) {
  if (!text) return {};
  const $regex = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return { $or: fields.map((field) => ({ [field]: { $regex, $options: 'i' } })) };
}

/** One page of a Mongoose query, in the shape the tables read (paginate in src/api/client.js). */
export async function findPage(query, { page, pageSize }) {
  const total = await query.model.countDocuments(query.getFilter());
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pages);
  const skip = (current - 1) * pageSize;
  const rows = await query.skip(skip).limit(pageSize).lean();
  return {
    rows,
    page: current,
    pageSize,
    total,
    pages,
    from: total === 0 ? 0 : skip + 1,
    to: Math.min(total, skip + pageSize),
  };
}
