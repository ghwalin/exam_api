/**
 * An event is unlocked for a user who is one of its supervisors. The
 * comparison of the e-mail addresses must ignore upper/lower case
 * (static/js/eventData.js).
 */
const {loadPage, waitFor} = require("./loadPage");

const EVENT_UUID = "11111111-1111-1111-1111-111111111111";
const routes = {
    "/events": [{
        event_uuid: EVENT_UUID,
        timestamp: "2099-01-01T10:00:00",
        rooms: ["H100"],
        supervisors: ["First.Supervisor@Example.test", "second@example.test"],
        status: "open",
    }],
    "/exams": [],
};

const doms = [];
afterEach(() => {
    doms.splice(0).forEach(dom => dom.window.close());
});

async function lockedFor(email) {
    const session = {email, role: "teacher", access: "t", refresh: "t"};
    const dom = await loadPage("eventExams.html", {routes, session});
    doms.push(dom);
    const select = dom.window.document.getElementById("dateSearch");
    const find = () => select.querySelector(`option[value="${EVENT_UUID}"]`);
    await waitFor(find);
    return find().getAttribute("data-locked");
}

test("supervisor is recognized with identical case", async () => {
    expect(await lockedFor("First.Supervisor@Example.test")).toBe("false");
});

test("supervisor is recognized regardless of upper/lower case", async () => {
    expect(await lockedFor("first.supervisor@example.test")).toBe("false");
    expect(await lockedFor("FIRST.SUPERVISOR@EXAMPLE.TEST")).toBe("false");
});

test("a person who is not a supervisor stays locked out", async () => {
    expect(await lockedFor("other@example.test")).toBe("true");
});
