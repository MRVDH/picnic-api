import type { PageClient } from "../../pages/page-client";
import { recordingClient, RequestCase } from "../request.fixtures";
import { UserService } from "./service";

const specification = { address_id: "a1", address_specification: { building_type: "HOUSE", front_door_guidance: "Blauwe deur" } };
const reminder = { day_of_week: "MONDAY" as const, time_of_day: [20, 30] as [number, number] };

const cases: RequestCase<UserService>[] = [
  ["getAvatar", (s) => s.getAvatar(), "GET", "/profile-menu/avatar", null],
  ["getAvatarOptions", (s) => s.getAvatarOptions(), "GET", "/profile-menu/avatars", null],
  ["setAvatar", (s) => s.setAvatar("i1"), "PUT", "/profile-menu/avatar", { type: "STANDARD_SELECTED", image_id: "i1" }],
  ["deleteAvatar", (s) => s.deleteAvatar(), "DELETE", "/profile-menu/avatar", null],
  ["setReminders", (s) => s.setReminders([reminder]), "PUT", "/reminders", [reminder]],
  ["getAddressSpecifications", (s) => s.getAddressSpecifications("a1"), "GET", "/address-specifications/a1", null],
  ["getAddressSpecificationFields", (s) => s.getAddressSpecificationFields(), "GET", "/address-specifications/enabled-fields", null],
  ["getAddressSpecificationMetadata", (s) => s.getAddressSpecificationMetadata("a1"), "GET", "/address-specifications/a1/metadata", null],
  ["setAddressSpecification", (s) => s.setAddressSpecification(specification), "POST", "/address-specifications", specification],
  ["getGiftCampaign", (s) => s.getGiftCampaign("c1"), "GET", "/user-gift-campaigns/c1", null],
  ["selectGift", (s) => s.selectGift("c1", "s1"), "POST", "/user-gift-campaigns/selection", { user_campaign_id: "c1", selected_article_id: "s1", status: "ACCEPTED" }],
  ["rejectGift", (s) => s.rejectGift("c1"), "POST", "/user-gift-campaigns/selection", { user_campaign_id: "c1", status: "REJECTED" }],
];

it.each(cases)("UserService.%s sends the app's request", async (_name, call, method, path, body) => {
  const { http, sent } = recordingClient();
  await call(new UserService(http, {} as PageClient));
  expect(sent).toEqual([expect.objectContaining({ method, path, body })]);
});

it("UserService.getReminders reads an empty answer as no reminders", async () => {
  expect(await new UserService(recordingClient().http, {} as PageClient).getReminders()).toEqual({ reminders: [] });
  expect(await new UserService(recordingClient({ reminders: [reminder] }).http, {} as PageClient).getReminders()).toEqual({ reminders: [reminder] });
});
