import { StackActions, useNavigation } from "@react-navigation/native";

const ROUTES = {
  "/": "Login",
  "/map": "Map",
  "/auth-success": "AuthSuccess",
} as const;

export type AppPath = keyof typeof ROUTES;

/** Tiny path-based wrapper over react-navigation so screens can call router.replace("/map"). */
export function useRouter() {
  const navigation = useNavigation();
  return {
    replace: (path: AppPath) => navigation.dispatch(StackActions.replace(ROUTES[path])),
  };
}
