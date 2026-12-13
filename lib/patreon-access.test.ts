import assert from "node:assert/strict"
import test from "node:test"
import { arrangeLibrary, campaignPage, checkoutHref, entitledTo, isCampaignCreator, membershipNotice, sameId, tierById, tierChoices, tierLabel, tierOptionLabel, tooLargeMessage, upgradeChoices, vanityFromPage, viewAsTier, type LibraryItem } from "./patreon-access.ts"

const studio = { id: "studio", title: "Studio", amountCents: 800 }
const listeners = { id: "listeners", title: "Listeners", amountCents: 300 }

test("an entitled tier title can open that file", () => {
  assert.equal(entitledTo({ tierTitle: "Studio", tierCents: null }, [studio]), true)
})

test("a higher amount opens a lower tier", () => {
  assert.equal(entitledTo({ tierTitle: "Listeners", tierCents: 300 }, [studio]), true)
})

test("a lower amount does not open a higher tier", () => {
  assert.equal(entitledTo({ tierTitle: "Studio", tierCents: 800 }, [listeners]), false)
})

test("a different title without an amount stays closed", () => {
  assert.equal(entitledTo({ tierTitle: "Studio", tierCents: null }, [listeners]), false)
})

test("tier titles stay in Patreon's wording", () => {
  assert.equal(tierLabel([listeners, studio]), "Listeners, Studio")
  assert.equal(tooLargeMessage("clip.mp4"), `"clip.mp4" is larger than 2 GB. Choose a smaller file.`)
})

test("the campaign owner is the creator even without a paid membership", () => {
  assert.equal(sameId("13709558", " 13709558 "), true)
  assert.equal(isCampaignCreator({ campaignId: "13709558", identityCampaignId: "13709558", ownsListedCampaign: false }), true)
  assert.equal(isCampaignCreator({ campaignId: "13709558", identityCampaignId: null, ownsListedCampaign: true }), true)
  assert.equal(isCampaignCreator({ campaignId: "13709558", identityCampaignId: null, ownsListedCampaign: false }), false)
})

test("a creator signed into the wrong campaign is told which one they own", () => {
  assert.match(membershipNotice({ admin: false, active: false, campaignId: "13709558", ownedIds: ["14481136"] }) ?? "", /14481136/)
  assert.equal(membershipNotice({ admin: true, active: false, campaignId: "14481136", ownedIds: ["14481136"] }), null)
  assert.match(membershipNotice({ admin: false, active: false, campaignId: "14481136", ownedIds: [] }) ?? "", /No active membership/)
})

test("a tier preview locks files above that amount", () => {
  const file: LibraryItem = {
    id: "clip",
    kind: "video",
    name: "Clip",
    size: 10,
    mime: "video/mp4",
    addedAt: 2,
    duration: null,
    tierTitle: "Studio",
    tierCents: 800,
    sample: false,
    locked: false,
    url: "/api/patreon/media/clip",
  }
  const withLine: LibraryItem = { ...file, instructions: [{ id: "line-1", kind: "phrase", text: "I am here." }] }
  assert.equal(viewAsTier(withLine, listeners).locked, true)
  assert.equal(viewAsTier(withLine, listeners).url, null)
  assert.deepEqual(viewAsTier(withLine, listeners).instructions, [])
  assert.equal(viewAsTier(withLine, studio).locked, false)
  assert.deepEqual(viewAsTier(withLine, studio).instructions, withLine.instructions)
  const lower: LibraryItem = { ...file, id: "note", name: "Note", addedAt: 1, tierTitle: "Listeners", tierCents: 300 }
  const arranged = arrangeLibrary([file, lower], "tier-up", null)
  assert.deepEqual(arranged.map((item) => item.name), ["Note", "Clip"])
  assert.deepEqual(arrangeLibrary([file, lower], "newest", "Studio").map((item) => item.id), ["clip"])
  assert.deepEqual(tierChoices([file, lower]).map((tier) => tier.title), ["Listeners", "Studio"])
})

test("an upgrade link only offers tiers above the current amount", () => {
  assert.equal(campaignPage("CamiliaTells"), "https://www.patreon.com/cw/CamiliaTells")
  assert.equal(campaignPage("bad slug"), null)
  assert.equal(vanityFromPage("https://www.patreon.com/cw/CamiliaTells"), "CamiliaTells")
  assert.equal(vanityFromPage("https://example.com/cw/CamiliaTells"), null)
  assert.equal(checkoutHref("CamiliaTells", "25401178"), "https://www.patreon.com/checkout/CamiliaTells?rid=25401178")
  assert.equal(checkoutHref("CamiliaTells", "nope"), null)
  const inner = { id: "25401217", title: "Inner", amountCents: 1500 }
  const tiers = [{ ...listeners, id: "25224332" }, { ...studio, id: "25401178" }, inner]
  assert.deepEqual(
    upgradeChoices(tiers, [listeners], "CamiliaTells").map((offer) => offer.title),
    ["Studio", "Inner"],
  )
  assert.deepEqual(upgradeChoices(tiers, [studio], "CamiliaTells").map((offer) => offer.id), ["25401217"])
  assert.deepEqual(upgradeChoices(tiers, [inner], "CamiliaTells"), [])
})

test("an upload can only name a tier returned for the creator", () => {
  assert.equal(tierById([listeners, studio], "studio")?.title, "Studio")
  assert.equal(tierById([listeners, studio], "missing"), null)
  assert.equal(tierOptionLabel(studio), "Studio · 8.00")
})
