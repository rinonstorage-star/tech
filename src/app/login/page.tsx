import { loginAction } from "@/app/login/actions";

type LoginPageProps = {
    searchParams: Promise<{ next?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
    const params = await searchParams;
    const next = params.next && params.next.startsWith("/") ? params.next : "/";

    return (
        <main className="main">
            <div className="container">
                <section className="section login-card">
                    <div className="section-title">Login</div>
                    <div className="section-subtitle">Masuk untuk mengelola data.</div>
                    <form action={loginAction} className="filters" style={{ gridTemplateColumns: "1fr" }}>
                        <input type="hidden" name="next" value={next} />
                        <input name="user" placeholder="Username" required />
                        <input type="password" name="pass" placeholder="Password" required />
                        <button type="submit">Masuk</button>
                    </form>
                </section>
            </div>
        </main>
    );
}
