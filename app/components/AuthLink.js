"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

// "Sign in" for visitors, "My profile" once logged in.
export default function AuthLink({ className = "" }) {
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setLoggedIn(!!data.session));
  }, []);

  return (
    <Link href={loggedIn ? "/profile" : "/login"} className={`whitespace-nowrap ${className}`}>
      {loggedIn ? "My profile" : "Sign in"}
    </Link>
  );
}
