import { Factory } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <Factory className="h-10 w-10 text-primary" />
          <CardTitle className="text-xl">Metal Frame MES</CardTitle>
          <CardDescription>Sign in to the production monitor</CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm />
          <p className="mt-6 text-center text-xs text-muted-foreground">
            Demo accounts — admin / admin123 · manager / manager123
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
