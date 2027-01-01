import mongoose from "mongoose";

const orderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      unique: true,
      required: true,
    },

    hotelReference: { type: String, unique: true, sparse: true },

    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true,
    },

    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
    },

    shopId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Shop",
      required: true,
    },

    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    customerName: {
      type: String,
      required: true,
    },

    customerPhone: {
      type: String,
      required: true,
    },

    customerAddress: {
      type: String,
      required: true,
    },

    customerCoordinates: {
      latitude: { type: Number, min: -90, max: 90 },
      longitude: { type: Number, min: -180, max: 180 },
    },

    deliveryInstructions: { type: String, trim: true, maxlength: 300, default: "" },

    ward: {
      type: String,
      trim: true,
    },

    bookingDetails: {
      roomType: String,
      checkIn: String,
      checkOut: String,
      nights: Number,
      guestCount: {
        type: Number,
        default: null,
      },

      extraBedAmount: {
        type: Number,
        default: null,
      },

      note: {
        type: String,
        default: "",
      },
    },

    transportationDetails: {
      fromCity: {
        type: String,
        default: "",
      },

      toCity: {
        type: String,
        default: "",
      },

      departureDate: {
        type: String,
        default: "",
      },

      departureTime: {
        type: String,
        default: "",
      },

      depositAmount: {
        type: Number,
        default: 0,
      },

      leftToPayAmount: {
        type: Number,
        default: 0,
      },
    },

    serviceType: {
      type: String,
      enum: [
        "shopping",
        "transportation",
        "hotel",
        "spa",
      ],
      required: true,
    },

    items: [
      {
        itemId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Item",
          required: true,
        },

        name: {
          type: String,
          required: true,
        },

        image: {
          type: String,
          default: null,
        },

        price: {
          type: Number,
          required: true,
        },

        quantity: {
          type: Number,
          required: true,
        },

        lineTotal: {
          type: Number,
          required: true,
        },

        selectedWholesaleTier: {
          minQty: {
            type: Number,
            default: null,
          },

          price: {
            type: Number,
            default: null,
          },
        },
      },
    ],

    receiptImage: {
      type: String,
      required: true,
    },

    paymentProvider: {
      type: String,
      enum: [
        "kbzpay",
        "wave",
        "kbzpay_1",
        "kbzpay_2",
        "mmqr_1",
        "mmqr_2",
      ],
      required: true,
    },

    totalAmount: {
      type: Number,
      required: true,
    },

    welcomeDiscount: Number,

    commissionRate: {
      type: Number,
      required: true,
      default: 1.5,
    },

    commissionAmount: {
      type: Number,
      required: true,
    },

    vendorEarning: {
      type: Number,
      required: true,
    },

    paymentStatus: {
      type: String,
      enum: [
        "pending",
        "paid",
        "rejected",
      ],
      default: "pending",
    },

    orderStatus: {
      type: String,
      enum: [
        "pending",
        "confirmed",
        "rejected",
      ],
      default: "pending",
    },

    vendorStatus: {
      type: String,
      enum: [
        "new",
        "accepted",
        "rejected",
        "preparing",
      ],
      default: "new",
    },

    settlementStatus: {
      type: String,
      enum: [
        "unsettled",
        "settled",
      ],
      default: "unsettled",
    },

    customerNotificationRead: {
      type: Boolean,
      default: false,
    },

    adminNotificationRead: {
      type: Boolean,
      default: false,
    },

    vendorNotificationRead: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

/*
 * ==================================================
 * Query indexes
 * ==================================================
 */

/*
 * Vendor order dashboard:
 *
 * Order.find({ vendorId })
 *   .sort({ createdAt: -1 })
 */
orderSchema.index({
  vendorId: 1,
  createdAt: -1,
});

/*
 * Customer order history:
 *
 * Order.find({ customerId })
 *   .sort({ createdAt: -1 })
 */
orderSchema.index({
  customerId: 1,
  createdAt: -1,
});

/*
 * Customer unread notifications:
 *
 * Order.find({
 *   customerId,
 *   customerNotificationRead: { $ne: true }
 * })
 * .sort({ createdAt: -1 })
 */
orderSchema.index({
  customerId: 1,
  customerNotificationRead: 1,
  createdAt: -1,
});

/*
 * Admin pending unread notifications:
 *
 * Order.find({
 *   orderStatus: "pending",
 *   adminNotificationRead: { $ne: true }
 * })
 * .sort({ createdAt: -1 })
 */
orderSchema.index({
  orderStatus: 1,
  adminNotificationRead: 1,
  createdAt: -1,
});

/*
 * Vendor actionable unread notifications:
 *
 * Order.find({
 *   vendorId,
 *   orderStatus: "confirmed",
 *   vendorStatus: "new",
 *   vendorNotificationRead: { $ne: true }
 * })
 * .sort({ createdAt: -1 })
 */
orderSchema.index({
  vendorId: 1,
  orderStatus: 1,
  vendorNotificationRead: 1,
  createdAt: -1,
});

orderSchema.index({ serviceType: 1, "items.itemId": 1, "bookingDetails.checkIn": 1, "bookingDetails.checkOut": 1 });

export default mongoose.models.Order ||
  mongoose.model("Order", orderSchema);
