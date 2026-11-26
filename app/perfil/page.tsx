import { redirect } from "next/navigation";

import { ProfilePage } from "@/features/lists/components";
import { getWorkspaceContext } from "@/features/lists/queries";
import { createClient } from "@/shared/lib/supabase/server";

type PerfilProps = {
  searchParams: Promise<{ espaco?: string }>;
};

export default async function Perfil({ searchParams }: PerfilProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { espaco } = await searchParams;
  const context = await getWorkspaceContext({ workspaceId: espaco });

  if (!context) redirect("/");

  return <ProfilePage context={context} currentUserId={user.id} email={user.email ?? null} />;
}
