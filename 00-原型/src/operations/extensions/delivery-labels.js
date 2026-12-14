
(() => {
  const deliveryWarningLabelMap = new Map([
    ["交付不达标预警", "新机交付未达标榜"],
    ["新机交付预警", "新机交付未达标榜"],
    ["翻新延期预警", "翻新机闭环延期榜"]
  ]);

  const replaceDeliveryLabel = (value) => {
    let nextValue = value;
    for (const [source, target] of deliveryWarningLabelMap) {
      nextValue = nextValue.replaceAll(source, target);
    }
    return nextValue;
  };

  const syncDeliveryLabels = (root) => {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) {
      const nextValue = replaceDeliveryLabel(root.data);
      if (nextValue !== root.data) root.data = nextValue;
      return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE) return;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let textNode = walker.nextNode();
    while (textNode) {
      const nextValue = replaceDeliveryLabel(textNode.data);
      if (nextValue !== textNode.data) textNode.data = nextValue;
      textNode = walker.nextNode();
    }
  };

  const handleDeliveryMutations = (records) => {
    for (const record of records) {
      if (record.type === "characterData") syncDeliveryLabels(record.target);
      for (const node of record.addedNodes) syncDeliveryLabels(node);
    }
  };

  /*
   * 交付榜名称只会出现在风险区及其详情弹层。旧实现监听整个 body，
   * 部门 TAB 每次插入大块内容时都会遍历全部文本节点，造成无关开销。
   */
  const deliveryAreaObserver = new MutationObserver(handleDeliveryMutations);
  const dialogObserver = new MutationObserver(handleDeliveryMutations);
  let observedRiskSection = null;
  const bindDeliveryArea = () => {
    const riskSection = document.getElementById("pb-risk");
    if (riskSection === observedRiskSection) return;
    deliveryAreaObserver.disconnect();
    observedRiskSection = riskSection;
    if (riskSection) {
      syncDeliveryLabels(riskSection);
      deliveryAreaObserver.observe(riskSection, { childList: true, subtree: true, characterData: true });
    }
  };

  const purchasingView = document.getElementById("purchasing-view");
  if (purchasingView) {
    syncDeliveryLabels(purchasingView);
    new MutationObserver(bindDeliveryArea).observe(purchasingView, { childList: true });
  }
  const dialog = document.getElementById("dialog");
  if (dialog) {
    syncDeliveryLabels(dialog);
    dialogObserver.observe(dialog, { childList: true, subtree: true, characterData: true });
  }
  bindDeliveryArea();
})();
