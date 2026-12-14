export function buildMatchUpdates(results, jobs, scoredAt = new Date()) {
  const ops = [];

  for (const [index, match] of results) {
    const job = jobs[index];
    if (!job) continue;

    ops.push({
      updateOne: {
        filter: { _id: job._id },
        update: { $set: { match: { ...match, scoredAt } } },
      },
    });
  }

  return ops;
}
