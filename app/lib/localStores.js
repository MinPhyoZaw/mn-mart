import connectDB from "./mongodb";
import Item from "../models/Item";
import Shop from "../models/Shop";

const activeShoppingStores = { category: /^shopping$/i, isActive: { $ne: false } };
const coverFields = { name: 1, image: 1 };
const DAY_MS = 24 * 60 * 60 * 1000;
const YANGON_UTC_OFFSET_MS = (6 * 60 + 30) * 60 * 1000;
const FEATURED_COUNT = 6;
const DIRECTORY_PAGE_SIZE = 24;

export async function getFeaturedLocalStores(now = new Date()) {
  await connectDB();
  const stores = await Shop.aggregate([
    { $match: activeShoppingStores },
    { $sort: { _id: 1 } },
    {
      $lookup: {
        from: Item.collection.name,
        localField: "_id",
        foreignField: "shopId",
        pipeline: [
          { $match: { type: { $in: ["food", "product"] }, isAvailable: { $ne: false } } },
          { $limit: 1 },
          { $project: { _id: 1 } },
        ],
        as: "availableItems",
      },
    },
    { $match: { "availableItems.0": { $exists: true } } },
    { $project: coverFields },
  ]);

  if (stores.length <= FEATURED_COUNT) return stores;
  const localDay = Math.floor((now.getTime() + YANGON_UTC_OFFSET_MS) / DAY_MS);
  // The Unix epoch began on Thursday. Adding three days starts each week on Monday.
  const week = Math.floor((localDay + 3) / 7);
  const start = (week * FEATURED_COUNT) % stores.length;
  return stores.slice(start, start + FEATURED_COUNT)
    .concat(stores.slice(0, Math.max(0, start + FEATURED_COUNT - stores.length)));
}

export async function getLocalStoreDirectory({ search, page }) {
  await connectDB();
  const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const filter = { ...activeShoppingStores };
  if (escapedSearch) filter.name = new RegExp(escapedSearch, "i");

  const total = await Shop.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / DIRECTORY_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const stores = await Shop.find(filter).select(coverFields).sort({ name: 1, _id: 1 })
    .skip((currentPage - 1) * DIRECTORY_PAGE_SIZE).limit(DIRECTORY_PAGE_SIZE).lean();

  return { stores, totalPages, currentPage };
}
