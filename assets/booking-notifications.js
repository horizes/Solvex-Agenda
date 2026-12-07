(() => {
  "use strict";

  const api = window[document.currentScript.dataset.agendaApi];
  const format = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo",
  });
  let current;
  let scheduled = false;

  function getCalendar() {
    const select = document.getElementById("agenda-profile-select");
    if (document.hidden || !select?.value || !select.getClientRects().length) return null;
    return select;
  }

  function createPanel(select) {
    const panel = document.createElement("details");
    panel.className = "admin-section";
    const title = document.createElement("summary");
    title.textContent = "Avisos de agendamento";
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    const list = document.createElement("ul");
    panel.append(title, status, list);
    select.closest("#agenda-profile-bar").after(panel);
    return { panel, status, list, title, select, calendarId: select.value, lastRefresh: 0 };
  }

  async function refresh() {
    const select = getCalendar();
    if (!select) {
      if (!document.hidden) {
        current?.panel.remove();
        current = undefined;
      }
      return;
    }
    if (current?.select !== select || current.calendarId !== select.value) {
      current?.panel.remove();
      current = createPanel(select);
    }
    const view = current;
    if (view.loading || Date.now() - view.lastRefresh < 30_000) return;
    view.lastRefresh = Date.now();
    view.loading = true;
    try {
      const result = await api.call("agendaNotifications", { calendarId: view.calendarId });
      if (current !== view || getCalendar()?.value !== view.calendarId) return;
      const { notices, emailConfigured } = result;
      const heading = notices.length ? "Avisos de agendamento (" + notices.length + ")" : "Avisos de agendamento";
      if (view.title.textContent !== heading) view.title.textContent = heading;
      const detail = !emailConfigured ? "O envio de e-mail ainda precisa ser configurado." :
        notices.some(notice => notice.emailState === "review") ? "Há avisos por e-mail que precisam de revisão." :
        notices.length ? "" : "Os novos agendamentos aparecerão aqui.";
      if (view.status.textContent !== detail) view.status.textContent = detail;
      view.list.replaceChildren(...notices.map(notice => {
        const item = document.createElement("li");
        const label = notice.status === "canceled" ? "Cancelado · " : "";
        item.textContent = label + format.format(new Date(notice.start_at)) + " · " +
          notice.subject + " · " + notice.protocol;
        return item;
      }));
    } catch {
      if (current === view && getCalendar()?.value === view.calendarId) {
        view.status.textContent = "Não foi possível atualizar os avisos. O aplicativo tentará novamente.";
      }
    } finally {
      view.loading = false;
    }
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      void refresh();
    });
  }

  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  document.addEventListener("change", event => {
    if (event.target.id === "agenda-profile-select") schedule();
  });
  document.addEventListener("visibilitychange", schedule);
  window.setInterval(schedule, 30_000);
  schedule();
})();
