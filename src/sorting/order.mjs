// src/sorting/order.mjs — stable ordering and direction labels.
import {
  SORT,
  COMPLETION_SCOPE,
  DIRECTION,
  RELATION_CHOICES,
} from "./choices.mjs";
import { userIdentifierFor } from "../bangumi/identity.mjs";
import {
  isCompletionRecord,
  isRelationRecord,
} from "../cache/friend-cache.mjs";

function compareReliableNumbers(leftValue, rightValue, isAscending) {
  const leftHasValue = Number.isFinite(leftValue);
  const rightHasValue = Number.isFinite(rightValue);
  if (leftHasValue && rightHasValue) {
    return (leftValue - rightValue) * (isAscending ? 1 : -1);
  }
  return Number(rightHasValue) - Number(leftHasValue);
}

const SORT_CONFIG = Object.freeze({
  [SORT.ADDED]: {
    defaultDirection: DIRECTION.ASCENDING,
    directionLabels: Object.freeze({
      [DIRECTION.ASCENDING]: "从旧到新",
      [DIRECTION.DESCENDING]: "从新到旧",
    }),
    compare(left, right, { isAscending }) {
      return (
        (left.originalIndex - right.originalIndex) * (isAscending ? 1 : -1)
      );
    },
  },
  [SORT.NAME]: {
    defaultDirection: DIRECTION.ASCENDING,
    directionLabels: Object.freeze({
      [DIRECTION.ASCENDING]: "升序",
      [DIRECTION.DESCENDING]: "降序",
    }),
    compare(left, right, { collator, isAscending }) {
      return (
        (isAscending ? 1 : -1) *
        collator.compare(left.displayName, right.displayName)
      );
    },
  },
  [SORT.ACTIVITY]: {
    defaultDirection: DIRECTION.DESCENDING,
    directionLabels: Object.freeze({
      [DIRECTION.ASCENDING]: "从旧到新",
      [DIRECTION.DESCENDING]: "从新到旧",
    }),
    readValue(friend, { friendCache }) {
      const activity = friendCache.activityFor(userIdentifierFor(friend));
      return activity?.kind === "active" ? activity.activityAtSeconds : null;
    },
  },
  [SORT.COMPLETION]: {
    defaultDirection: DIRECTION.DESCENDING,
    directionLabels: Object.freeze({
      [DIRECTION.ASCENDING]: "从低到高",
      [DIRECTION.DESCENDING]: "从高到低",
    }),
    readValue(friend, { completionScope, friendCache }) {
      const completion = friendCache.completionFor(
        userIdentifierFor(friend),
        completionScope,
      );
      return isCompletionRecord(completion) ? completion.value : null;
    },
  },
  [SORT.RELATION]: {
    defaultDirection: DIRECTION.DESCENDING,
    directionLabels: Object.freeze({
      [DIRECTION.ASCENDING]: "从低到高",
      [DIRECTION.DESCENDING]: "从高到低",
    }),
    readValue(friend, { relationSelection, friendCache }) {
      const relation = friendCache.relationFor(
        userIdentifierFor(friend),
        relationSelection,
      );
      return isRelationRecord(relation, relationSelection.metric)
        ? relation.value
        : null;
    },
  },
  [SORT.TIETIE]: {
    defaultDirection: DIRECTION.DESCENDING,
    directionLabels: Object.freeze({
      [DIRECTION.ASCENDING]: "从低到高",
      [DIRECTION.DESCENDING]: "从高到低",
    }),
    readValue(friend, { tietieResult }) {
      if (!tietieResult?.complete) return null;
      return tietieResult.counts.get(userIdentifierFor(friend)) ?? 0;
    },
  },
});
// SORT is a closed enum: every criterion above declares a config, so these
// readers index directly and an unknown criterion surfaces immediately.
function directionLabelsFor(criterion) {
  return { ...SORT_CONFIG[criterion].directionLabels };
}

function defaultDirectionFor(criterion) {
  return SORT_CONFIG[criterion].defaultDirection;
}

function isAscendingDirection(direction, criterion) {
  const effectiveDirection = direction || defaultDirectionFor(criterion);
  return effectiveDirection === DIRECTION.ASCENDING;
}

function relationSelectionFor(relationSelection) {
  return { metric: RELATION_CHOICES[0].value, ...relationSelection };
}

// 展示名称比较的唯一配置点：数值感知、大小写不敏感；sortFriends
// 默认参数与页面初始化共享同一工厂。
function nameCollator() {
  return new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

function sortFriends(
  friends,
  {
    criterion,
    // Required for the remote sorts (activity/completion/relation); local
    // sorts (added/name) never touch the friend cache.
    friendCache,
    collator = nameCollator(),
    direction,
    completionScope = COMPLETION_SCOPE.ALL,
    relationSelection,
    tietieResult,
  } = {},
) {
  const orderedFriends = [...friends];
  const isAscending = isAscendingDirection(direction, criterion);
  const { compare, readValue } = SORT_CONFIG[criterion];
  if (readValue) {
    const context = {
      friendCache,
      completionScope,
      relationSelection: relationSelectionFor(relationSelection),
      tietieResult,
    };
    const sortValues = new Map();
    for (const friend of friends)
      sortValues.set(friend, readValue(friend, context));
    orderedFriends.sort((left, right) =>
      compareReliableNumbers(
        sortValues.get(left),
        sortValues.get(right),
        isAscending,
      ),
    );
    return { orderedFriends, sortValues };
  }
  orderedFriends.sort((left, right) =>
    compare(left, right, { collator, isAscending }),
  );
  return { orderedFriends, sortValues: null };
}

export {
  SORT_CONFIG,
  directionLabelsFor,
  defaultDirectionFor,
  nameCollator,
  sortFriends,
};
