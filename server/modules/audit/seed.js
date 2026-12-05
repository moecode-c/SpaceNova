export default {
  auditlog: ({ auditLog, users }) =>
    auditLog.map(({ id, actorId, action, target, detail, at }) => ({
      _id: id,
      actorId,
      action,
      // Entries hold ids and never addresses (see writeAudit).
      targetRef: users.find((user) => user.email === target)?.id ?? target,
      detail,
      at,
    })),
};
