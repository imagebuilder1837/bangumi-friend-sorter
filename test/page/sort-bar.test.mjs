import test from "node:test";
import assert from "node:assert/strict";
import { createSortBar } from "../../src/page/sort-bar.mjs";
import { friendPageWith } from "../support/dom.mjs";
import {
  statusFor,
  mainSortControl,
  directionButtonsFor,
  dropdownButtonFor,
  menuItemFor,
  renderState,
  sortBarUnderTest,
} from "../support/sort-bar.mjs";

test("排序栏回传排序意图并标明当前目标和方向", () => {
  const page = friendPageWith([]);
  const selections = [];
  const directions = [];
  const sortBar = createSortBar(page.document, { list: page.list });
  sortBar.bind({
    selectCriterion: (criterion, selection) =>
      selections.push([criterion, selection]),
    selectDirection: (direction) => directions.push(direction),
  });
  sortBar.mount();
  const directionButtons = directionButtonsFor(page);

  sortBar.render(renderState({ criterion: "name", direction: "desc" }));
  assert.equal(
    mainSortControl(page, "名称").getAttribute("aria-current"),
    "true",
  );
  assert.equal(directionButtons[1].getAttribute("aria-current"), "true");

  directionButtons[0].click();
  mainSortControl(page, "上次活跃").click();
  assert.deepEqual(directions, ["asc"]);
  assert.deepEqual(selections, [["activity", undefined]]);
});

test("选择完成统计范围时同时标明当前主按钮与子项", () => {
  const page = friendPageWith([]);
  const sortBar = sortBarUnderTest(page);
  const toggle = dropdownButtonFor(page, "完成条目数");
  sortBar.render(
    renderState({ criterion: "completion", direction: "desc", selection: "2" }),
  );
  assert.equal(toggle.getAttribute("aria-current"), "true");
  assert.equal(
    menuItemFor(page, "完成条目数", "动画").getAttribute("aria-current"),
    "true",
  );
});

test("喜好契合菜单按指标回调并直接点击默认选择同步率", () => {
  const selected = [];
  const page = friendPageWith([]);
  const sortBar = sortBarUnderTest(page, {
    onSelectCriterion: (criterion, metric) =>
      selected.push([criterion, metric]),
  });
  const toggle = dropdownButtonFor(page, "喜好契合");
  sortBar.render(
    renderState({
      criterion: "relation",
      direction: "desc",
      selection: "commonLikes",
    }),
  );
  assert.equal(toggle.getAttribute("aria-current"), "true");
  assert.equal(
    menuItemFor(page, "喜好契合", "共同喜好数").getAttribute("aria-current"),
    "true",
  );
  toggle.click();
  menuItemFor(page, "喜好契合", "共同喜好数").click();
  assert.deepEqual(selected, [
    ["relation", "syncRate"],
    ["relation", "commonLikes"],
  ]);
});

test("排序栏重复渲染相同展示顺序时不重排列表，且意图回调只能绑定一次", () => {
  const page = friendPageWith([
    { href: "/user/a", name: "A" },
    { href: "/user/b", name: "B" },
  ]);
  const sortBar = sortBarUnderTest(page);
  assert.throws(
    () =>
      sortBar.bind({ selectCriterion: () => {}, selectDirection: () => {} }),
    /只能绑定一次/,
  );

  const ordered = [{ originalIndex: 0 }, { originalIndex: 1 }];
  sortBar.render(renderState({ orderedFriends: ordered }));
  const sentinel = page.document.createElement("span");
  page.list.append(sentinel);
  sortBar.render(
    renderState({
      statusMessage: "“名称”获取完成",
      orderedFriends: [...ordered],
    }),
  );
  assert.equal(statusFor(page).textContent, "“名称”获取完成");
  assert.equal(page.list.children.at(-1), sentinel);
});
