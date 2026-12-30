using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace StockService.Data.Migrations
{
    /// <inheritdoc />
    public partial class OnlineStore : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Category",
                table: "Products",
                type: "character varying(30)",
                maxLength: 30,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "Description",
                table: "Products",
                type: "character varying(300)",
                maxLength: 300,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<decimal>(
                name: "Price",
                table: "Products",
                type: "numeric(12,2)",
                precision: 12,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<int>(
                name: "Copies",
                table: "OutboxMessages",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<Guid>(
                name: "OrderId",
                table: "OutboxMessages",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.CreateTable(
                name: "MessageAttempts",
                columns: table => new
                {
                    Id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    MessageId = table.Column<string>(type: "text", nullable: false),
                    OrderId = table.Column<Guid>(type: "uuid", nullable: false),
                    Queue = table.Column<string>(type: "text", nullable: false),
                    Attempt = table.Column<int>(type: "integer", nullable: false),
                    Outcome = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Error = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: true),
                    StartedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    FinishedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MessageAttempts", x => x.Id);
                });

            migrationBuilder.UpdateData(
                table: "Products",
                keyColumn: "Id",
                keyValue: "keyboard",
                columns: new[] { "Category", "Description", "Price" },
                values: new object[] { "Computer", "Compact 75% layout with tactile switches and a solid metal plate. Works over USB-C or Bluetooth.", 6499m });

            migrationBuilder.UpdateData(
                table: "Products",
                keyColumn: "Id",
                keyValue: "monitor",
                columns: new[] { "Category", "Description", "Price" },
                values: new object[] { "Computer", "Sharp 1440p panel with thin edges. One USB-C cable carries the picture and charges your laptop.", 18999m });

            migrationBuilder.UpdateData(
                table: "Products",
                keyColumn: "Id",
                keyValue: "mouse",
                columns: new[] { "Category", "Description", "Price" },
                values: new object[] { "Computer", "Quiet clicks and a shape that suits both hands. One charge lasts for weeks.", 1899m });

            migrationBuilder.InsertData(
                table: "Products",
                columns: new[] { "Id", "Available", "Category", "Description", "Name", "Price" },
                values: new object[,]
                {
                    { "chair", 8, "Furniture", "Breathable mesh back with adjustable lumbar support, arms and seat height.", "Ergonomic chair", 15999m },
                    { "desk", 6, "Furniture", "Moves from sitting to standing at the press of a button and remembers two heights.", "Standing desk", 27999m },
                    { "headphones", 18, "Audio", "Soft over-ear cushions and strong noise cancelling, for focused work in a loud place.", "Noise-cancelling headphones", 12999m },
                    { "lamp", 30, "Desk extras", "Warm to cool light with a dimmer, on an arm that stays where you put it.", "LED desk lamp", 2799m },
                    { "laptop-stand", 35, "Desk extras", "Lifts the screen to eye level and lets air flow under the laptop. Folds flat.", "Aluminium laptop stand", 1999m },
                    { "mug", 60, "Desk extras", "Holds 350 ml, keeps its heat and survives the dishwasher.", "Ceramic mug", 499m },
                    { "plant", 12, "Desk extras", "An easy snake plant in a clay pot. Needs little light and water every two weeks.", "Desk plant", 799m },
                    { "speakers", 14, "Audio", "A small pair with full sound. Connect by cable or Bluetooth, with the volume knob on the front.", "Desktop speakers", 5499m },
                    { "webcam", 22, "Computer", "Clear 1080p video in a dim room, two microphones and a cover for the lens.", "Full HD webcam", 4299m }
                });

            // The outbox now records which order a message is about. It is already inside the message.
            migrationBuilder.Sql("""
                UPDATE "OutboxMessages" SET "OrderId" = ("Body"::json ->> 'OrderId')::uuid;
                """);

            migrationBuilder.CreateIndex(
                name: "IX_OutboxMessages_OrderId",
                table: "OutboxMessages",
                column: "OrderId");

            migrationBuilder.CreateIndex(
                name: "IX_MessageAttempts_OrderId",
                table: "MessageAttempts",
                column: "OrderId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "MessageAttempts");

            migrationBuilder.DropIndex(
                name: "IX_OutboxMessages_OrderId",
                table: "OutboxMessages");

            migrationBuilder.DeleteData(
                table: "Products",
                keyColumn: "Id",
                keyValue: "chair");

            migrationBuilder.DeleteData(
                table: "Products",
                keyColumn: "Id",
                keyValue: "desk");

            migrationBuilder.DeleteData(
                table: "Products",
                keyColumn: "Id",
                keyValue: "headphones");

            migrationBuilder.DeleteData(
                table: "Products",
                keyColumn: "Id",
                keyValue: "lamp");

            migrationBuilder.DeleteData(
                table: "Products",
                keyColumn: "Id",
                keyValue: "laptop-stand");

            migrationBuilder.DeleteData(
                table: "Products",
                keyColumn: "Id",
                keyValue: "mug");

            migrationBuilder.DeleteData(
                table: "Products",
                keyColumn: "Id",
                keyValue: "plant");

            migrationBuilder.DeleteData(
                table: "Products",
                keyColumn: "Id",
                keyValue: "speakers");

            migrationBuilder.DeleteData(
                table: "Products",
                keyColumn: "Id",
                keyValue: "webcam");

            migrationBuilder.DropColumn(
                name: "Category",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "Description",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "Price",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "Copies",
                table: "OutboxMessages");

            migrationBuilder.DropColumn(
                name: "OrderId",
                table: "OutboxMessages");
        }
    }
}
