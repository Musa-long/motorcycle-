"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Product = {
  id: string;
  name: string;
  brand: string;
  description: string | null;
  price_ngn: number;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
};

const emptyForm = {
  name: "",
  brand: "",
  description: "",
  price_ngn: "",
  image_url: "",
  is_active: true,
};

export default function AdminPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [message, setMessage] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    checkAdmin();
  }, []);

  async function checkAdmin() {
    setLoading(true);
    setMessage("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setMessage(
        "Login error: " +
          (userError?.message || "No logged-in user found.")
      );
      setLoading(false);
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      setMessage("Profile error: " + profileError.message);
      setLoading(false);
      return;
    }

    if (!profile) {
      setMessage("No profile found for your logged-in account.");
      setLoading(false);
      return;
    }

    if (profile.role !== "admin") {
      setMessage("Your account role is: " + profile.role);
      setLoading(false);
      return;
    }

    setAuthorized(true);
    await loadProducts();
    setLoading(false);
  }

  async function loadProducts() {
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage("Could not load products: " + error.message);
      return;
    }

    setProducts((data || []) as Product[]);
  }

  function handleChange(
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!form.name.trim() || !form.brand.trim() || !form.price_ngn) {
      setMessage("Please enter the motorcycle name, brand and price.");
      return;
    }

    const price = Number(form.price_ngn);

    if (!Number.isFinite(price) || price <= 0) {
      setMessage("Please enter a valid motorcycle price.");
      return;
    }

    setSaving(true);
    setMessage("");

    const productData = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      description: form.description.trim(),
      price_ngn: price,
      image_url: form.image_url.trim() || null,
      is_active: form.is_active,
    };

    let error;

    if (editingId) {
      const result = await supabase
        .from("products")
        .update(productData)
        .eq("id", editingId);

      error = result.error;
    } else {
      const result = await supabase
        .from("products")
        .insert([productData]);

      error = result.error;
    }

    if (error) {
      setMessage("Save failed: " + error.message);
      setSaving(false);
      return;
    }

    setMessage(
      editingId
        ? "Motorcycle updated successfully."
        : "Motorcycle added successfully."
    );

    setForm(emptyForm);
    setEditingId(null);

    await loadProducts();

    setSaving(false);
  }

  function editProduct(product: Product) {
    setEditingId(product.id);

    setForm({
      name: product.name || "",
      brand: product.brand || "",
      description: product.description || "",
      price_ngn: String(product.price_ngn),
      image_url: product.image_url || "",
      is_active: product.is_active,
    });

    setMessage("Editing " + product.name);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    setMessage("");
  }

  async function deleteProduct(id: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this motorcycle?"
    );

    if (!confirmed) return;

    setMessage("");

    const { error } = await supabase
      .from("products")
      .delete()
      .eq("id", id);

    if (error) {
      setMessage("Delete failed: " + error.message);
      return;
    }

    setMessage("Motorcycle deleted successfully.");
    await loadProducts();
  }

  async function toggleProduct(product: Product) {
    const { error } = await supabase
      .from("products")
      .update({ is_active: !product.is_active })
      .eq("id", product.id);

    if (error) {
      setMessage("Update failed: " + error.message);
      return;
    }

    setMessage("Motorcycle status updated.");
    await loadProducts();
  }

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <p>Checking administrator access...</p>
      </main>
    );
  }

  if (!authorized) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border p-6 text-center">
          <h1 className="text-2xl font-bold mb-4">
            Access Denied
          </h1>

          <p className="text-red-600 mb-6">
            {message || "Administrator permission required."}
          </p>

          <button
            onClick={() => router.push("/login")}
            className="bg-black text-white px-6 py-3 rounded-lg"
          >
            Go to Login
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100 p-4 md:p-8">
      <div className="max-w-6xl mx-auto">

        <header className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold">
              EuroMoto Direct
            </h1>
            <p className="text-gray-600">
              Administrator Dashboard
            </p>
          </div>

          <div className="flex gap-3">
            <Link
              href="/"
              className="bg-white border px-4 py-2 rounded-lg"
            >
              View Website
            </Link>

            <button
              onClick={logout}
              className="bg-red-600 text-white px-4 py-2 rounded-lg"
            >
              Logout
            </button>
          </div>
        </header>

        {message && (
          <div className="bg-blue-50 border border-blue-200 text-blue-800 p-4 rounded-lg mb-6">
            {message}
          </div>
        )}

        <section className="bg-white rounded-xl shadow-sm p-5 mb-8">
          <h2 className="text-xl font-bold mb-5">
            {editingId ? "Edit Motorcycle" : "Add New Motorcycle"}
          </h2>

          <form onSubmit={handleSave} className="space-y-4">

            <div>
              <label className="block font-medium mb-1">
                Motorcycle Name
              </label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Example: Yamaha R1"
                className="w-full border rounded-lg p-3"
                required
              />
            </div>

            <div>
              <label className="block font-medium mb-1">
                Brand
              </label>
              <input
                name="brand"
                value={form.brand}
                onChange={handleChange}
                placeholder="Example: Yamaha"
                className="w-full border rounded-lg p-3"
                required
              />
            </div>

            <div>
              <label className="block font-medium mb-1">
                Description
              </label>
              <textarea
                name="description"
                value={form.description}
                onChange={handleChange}
                placeholder="Motorcycle description"
                rows={4}
                className="w-full border rounded-lg p-3"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">
                Price (NGN)
              </label>
              <input
                type="number"
                name="price_ngn"
                value={form.price_ngn}
                onChange={handleChange}
                placeholder="Example: 5000000"
                min="1"
                className="w-full border rounded-lg p-3"
                required
              />
            </div>

            <div>
              <label className="block font-medium mb-1">
                Motorcycle Image URL
              </label>
              <input
                name="image_url"
                value={form.image_url}
                onChange={handleChange}
                placeholder="https://example.com/motorcycle.jpg"
                className="w-full border rounded-lg p-3"
              />
            </div>

            <div>
              <label className="block font-medium mb-1">
                Listing Status
              </label>
              <select
                name="is_active"
                value={String(form.is_active)}
                onChange={(e) =>
                  setForm((previous) => ({
                    ...previous,
                    is_active: e.target.value === "true",
                  }))
                }
                className="w-full border rounded-lg p-3"
              >
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="bg-black text-white px-6 py-3 rounded-lg disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingId
                  ? "Update Motorcycle"
                  : "Add Motorcycle"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="bg-gray-200 px-6 py-3 rounded-lg"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="bg-white rounded-xl shadow-sm p-5">
          <div className="flex justify-between items-center mb-5">
            <h2 className="text-xl font-bold">
              Motorcycle Inventory
            </h2>

            <span className="bg-gray-100 px-3 py-1 rounded-full">
              {products.length} Products
            </span>
          </div>

          {products.length === 0 ? (
            <p className="text-gray-500">
              No motorcycles have been added yet.
            </p>
          ) : (
            <div className="space-y-4">
              {products.map((product) => (
                <div
                  key={product.id}
                  className="border rounded-xl p-4 flex flex-col md:flex-row gap-4"
                >
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={product.name}
                      className="w-full md:w-36 h-32 object-cover rounded-lg"
                    />
                  ) : (
                    <div className="w-full md:w-36 h-32 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400">
                      No Image
                    </div>
                  )}

                  <div className="flex-1">
                    <h3 className="text-lg font-bold">
                      {product.name}
                    </h3>

                    <p className="text-gray-600">
                      {product.brand}
                    </p>

                    <p className="font-semibold mt-2">
                      ₦{Number(product.price_ngn).toLocaleString("en-NG")}
                    </p>

                    <p className="text-sm mt-2">
                      Status:{" "}
                      <span
                        className={
                          product.is_active
                            ? "text-green-600"
                            : "text-red-600"
                        }
                      >
                        {product.is_active ? "Active" : "Inactive"}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 items-center">
                    <button
                      onClick={() => editProduct(product)}
                      className="bg-blue-600 text-white px-3 py-2 rounded-lg"
                    >
                      Edit
                    </button>

                    <button
                      onClick={() => toggleProduct(product)}
                      className="bg-gray-700 text-white px-3 py-2 rounded-lg"
                    >
                      {product.is_active ? "Deactivate" : "Activate"}
                    </button>

                    <button
                      onClick={() => deleteProduct(product.id)}
                      className="bg-red-600 text-white px-3 py-2 rounded-lg"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

      </div>
    </main>
  );
      }
