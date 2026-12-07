import { QuickActionBoxProps } from "../components/quickActionBox";

export const QUICK_ACTIONS: QuickActionBoxProps[] = [
  {
    icon: "add_medication",
    label: "Add\nMedication",
    route: "/add",
    color: "white",
    gradient: ["#00f7007c", "#009500"] as [string, string],
  },
  {
    icon: "calander",
    label: "Calendar\nView",
    route: "/calendar",
    color: "white",
    gradient: ["#0059ff4b", "#0059ff"] as [string, string],
  },
  {
    icon: "history",
    label: "History\nLog",
    route: "/history",
    color: "white",
    gradient: ["#fb00ff3b", "#a200a4"] as [string, string],
  },
  {
    icon: "refill_tracker",
    label: "Refill\nTracker",
    route: "/refills",
    color: "white",
    gradient: ["#f9a60055", "#f9a600"] as [string, string],
  },
];
